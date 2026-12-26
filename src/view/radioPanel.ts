import { intercept, interceptLog, type Intercept } from '../sim/codes';
import { CONFIG } from '../sim/config';
import { cellCenter } from '../sim/grid';
import type { MarkKind } from '../sim/marks';
import { operationLog, operationMessage, radioStrength, type RadioMessage } from '../sim/radio';
import type { Point } from '../sim/geometry';
import type { World } from '../sim/world';
import { attachDialog, openDialog } from './dialog';
import { formatAge, formatCell, formatFrequency } from './format';

/** Så nær en oppgitt frekvens, i kHz, hopper skyveren til den. Ellers er den vrien å treffe. */
const SNAP = 200;
const FLASH_MS = 4000;

/** En melding slik den vises, og stedet den gjelder når den gir en hel rute. */
interface Entry {
  text: string;
  time: number;
  spot: { kind: MarkKind; position: Point } | null;
}

interface RadioActions {
  onTune: (frequency: number) => void;
  onMark: (position: Point, kind: MarkKind) => void;
  onLogOpen: () => void;
  onLogClose: () => void;
}

/** Hele radioen. Den ligger oppe til høyre på kartet uansett fane. */
export class RadioPanel {
  private readonly root = document.querySelector<HTMLElement>('#radio')!;
  private readonly frequency = this.find('.frequency');
  private readonly bars = [...this.find('.bars').children];
  private readonly slider = this.find<HTMLInputElement>('input');
  private readonly operation = this.find('.operation');
  private readonly enemy = this.find('.enemy');
  private readonly message = this.find<HTMLButtonElement>('.message');
  private readonly text = this.find('.text');
  private given: number[] = [];
  private readonly log: HTMLDialogElement;
  private world: World | null = null;
  private flashTimer = 0;

  constructor(private readonly actions: RadioActions) {
    const { minFrequency, maxFrequency, step } = CONFIG.radio;
    Object.assign(this.slider, { min: minFrequency, max: maxFrequency, step });
    this.slider.addEventListener('input', () => {
      const value = Number(this.slider.value);
      actions.onTune(this.given.find((other) => Math.abs(other - value) <= SNAP) ?? value);
    });
    this.log = attachDialog('log', actions.onLogClose);
    document.querySelector('#log-close')!.addEventListener('click', () => this.log.close());
    this.message.addEventListener('click', () => this.openLog());
  }

  update(world: World): void {
    this.world = world;
    const { frequency, operation } = world.radio;
    const enemy = world.coded.frequency;
    this.given = [operation, enemy];
    this.frequency.textContent = `${formatFrequency(frequency)} MHz`;
    this.slider.value = String(frequency);
    this.slider.setAttribute('aria-valuetext', `${formatFrequency(frequency)} MHz`);
    const lit = Math.round(radioStrength(world) * this.bars.length);
    this.bars.forEach((bar, i) => bar.classList.toggle('lit', i < lit));
    for (const [element, own] of [[this.operation, operation], [this.enemy, enemy]] as const) {
      element.lastElementChild!.textContent = formatFrequency(own);
      element.classList.toggle('tuned', own === frequency);
      const { minFrequency, maxFrequency } = CONFIG.radio;
      const share = (own - minFrequency) / (maxFrequency - minFrequency);
      this.root.style.setProperty(`--${element.classList[0]}`, String(share));
    }

    this.text.textContent = latest(world);
    this.message.disabled = entries(world).length === 0;
  }

  /** En ny melding lyser opp, så den ikke trenger å dekke kartet. */
  flash(): void {
    this.message.classList.add('new');
    clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => this.message.classList.remove('new'), FLASH_MS);
  }

  /** Loggen med alt spilleren har hørt. Et trykk på en melding viser stedet på kartet. */
  private openLog(): void {
    const { world } = this;
    if (!world) return;
    this.log.querySelector('ul')!.replaceChildren(
      ...entries(world).map(({ text, time, spot }) => {
        const [item, button] = [document.createElement('li'), document.createElement('button')];
        const [title, age] = [document.createElement('b'), document.createElement('span')];
        title.textContent = text;
        age.textContent = formatAge(world.time - time);
        button.append(title, age);
        button.disabled = spot === null;
        button.addEventListener('click', () => {
          this.log.close();
          if (spot) this.actions.onMark(spot.position, spot.kind);
        });
        item.append(button);
        return item;
      }),
    );
    this.actions.onLogOpen();
    openDialog(this.log);
  }

  private find<T extends HTMLElement>(selector: string): T {
    return this.root.querySelector<T>(selector)!;
  }
}

/** Meldingen som hører til frekvensen spilleren lytter på. */
function latest(world: World): string {
  const { frequency, operation } = world.radio;
  const write = ({ text, time }: Entry) => `${text}, ${formatAge(world.time - time)}`;
  if (frequency === operation) {
    const message = operationMessage(world);
    return message ? write(fromOperation(message)) : 'Venter på melding.';
  }
  if (frequency !== world.coded.frequency) return 'Bare støy.';
  if (world.stranger.destroyed) return 'Fienden er stille.';
  const message = intercept(world);
  return message ? write(fromEnemy(message)) : 'Venter på signal.';
}

/** Meldingene fra begge frekvensene, nyeste først. */
function entries(world: World): Entry[] {
  return [
    ...operationLog(world).map(fromOperation),
    ...interceptLog(world).map(fromEnemy),
  ].sort((a, b) => b.time - a.time);
}

function fromOperation({ kind, time, column, row, done }: RadioMessage): Entry {
  const where = formatCell(column, row);
  if (done) return { text: `Depot i ${where} er funnet`, time, spot: null };
  const cell = column === null || row === null ? null : { column, row };
  return {
    text: `${kind === 'depot' ? 'Depot' : 'Fiende sett'} i ${where}`,
    time,
    spot: cell && { kind: kind === 'depot' ? 'depot' : 'vessel', position: cellCenter(cell) },
  };
}

function fromEnemy({ cipher, position, target, time }: Intercept): Entry {
  if (!position) return { text: `Kryptert: ${cipher}`, time, spot: null };
  const goal = target ? `, skal til ${formatCell(target.column, target.row)}` : '';
  return {
    text: `Fiende i ${formatCell(position.column, position.row)}${goal}`,
    time,
    spot: { kind: 'vessel', position: cellCenter(position) },
  };
}
