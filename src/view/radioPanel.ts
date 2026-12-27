import { intercept, interceptLog, type Intercept } from '../sim/codes';
import { CONFIG } from '../sim/config';
import { cellCenter } from '../sim/grid';
import type { MarkKind } from '../sim/marks';
import { operationLog, operationMessage, radioStrength, type RadioMessage } from '../sim/radio';
import type { Point } from '../sim/geometry';
import type { World } from '../sim/world';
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
  /** Spilleren trykker på radiolinja i en annen fane. */
  onOpen: () => void;
}

/** Radioen: fanen med skyver og logg, og linja som står i de andre fanene. */
export class RadioPanel {
  private readonly root = document.querySelector<HTMLElement>('#panel-radio')!;
  private readonly frequency = this.root.querySelector('.frequency')!;
  private readonly bars = [...this.root.querySelector('.bars')!.children];
  private readonly slider = this.root.querySelector('input')!;
  private readonly status = this.root.querySelector('.reception')!;
  private readonly log = this.root.querySelector('.log')!;
  private readonly line = document.querySelector<HTMLButtonElement>('#radio-line')!;
  private readonly lineText = this.line.querySelector('.text')!;
  /** De to oppgitte frekvensene står både i fanen og på linja. */
  private readonly operation = [...document.querySelectorAll<HTMLElement>('.operation')];
  private readonly enemy = [...document.querySelectorAll<HTMLElement>('.enemy')];
  private readonly rows: { button: HTMLButtonElement; title: Element; age: Element }[] = [];
  private given: number[] = [];
  private entries: Entry[] = [];
  private flashTimer = 0;

  constructor(private readonly actions: RadioActions) {
    const { minFrequency, maxFrequency, step } = CONFIG.radio;
    Object.assign(this.slider, { min: minFrequency, max: maxFrequency, step });
    this.slider.addEventListener('input', () => {
      const value = Number(this.slider.value);
      actions.onTune(this.given.find((other) => Math.abs(other - value) <= SNAP) ?? value);
    });
    this.line.addEventListener('click', actions.onOpen);
  }

  update(world: World): void {
    const { frequency, operation } = world.radio;
    const enemy = world.coded.frequency;
    this.given = [operation, enemy];
    this.frequency.textContent = `${formatFrequency(frequency)} MHz`;
    this.slider.value = String(frequency);
    this.slider.setAttribute('aria-valuetext', `${formatFrequency(frequency)} MHz`);
    const lit = Math.round(radioStrength(world) * this.bars.length);
    this.bars.forEach((bar, i) => bar.classList.toggle('lit', i < lit));
    this.showGiven('operation', this.operation, operation, frequency);
    this.showGiven('enemy', this.enemy, enemy, frequency);

    const { message, status } = latest(world);
    this.lineText.textContent = message
      ? `${message.text}, ${formatAge(world.time - message.time)}`
      : status;
    this.status.textContent = message ? `Siste melding ${formatAge(world.time - message.time)}` : status;
    this.entries = entries(world);
    this.showLog(world);
  }

  /** En ny melding lyser opp, så den ikke trenger å dekke kartet. */
  flash(): void {
    const flashing = [this.line, this.log];
    for (const element of flashing) element.classList.add('new');
    clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => {
      for (const element of flashing) element.classList.remove('new');
    }, FLASH_MS);
  }

  private showGiven(name: string, elements: HTMLElement[], own: number, frequency: number): void {
    const { minFrequency, maxFrequency } = CONFIG.radio;
    const share = (own - minFrequency) / (maxFrequency - minFrequency);
    this.root.style.setProperty(`--${name}`, String(share));
    for (const element of elements) {
      element.lastElementChild!.textContent = formatFrequency(own);
      element.classList.toggle('tuned', own === frequency);
    }
  }

  /** Radene gjenbrukes, så et trykk ikke går tapt når alderen på en melding endres. */
  private showLog(world: World): void {
    while (this.rows.length < this.entries.length) this.addRow(this.rows.length);
    this.rows.forEach(({ button, title, age }, i) => {
      const entry = this.entries[i];
      button.hidden = !entry;
      if (!entry) return;
      title.textContent = entry.text;
      age.textContent = formatAge(world.time - entry.time);
      button.disabled = entry.spot === null;
    });
  }

  /** Et trykk på en melding viser stedet på kartet. */
  private addRow(index: number): void {
    const [button, title, age] = [
      document.createElement('button'),
      document.createElement('b'),
      document.createElement('span'),
    ];
    button.append(title, age);
    button.addEventListener('click', () => {
      const spot = this.entries[index]?.spot;
      if (spot) this.actions.onMark(spot.position, spot.kind);
    });
    this.log.append(button);
    this.rows.push({ button, title, age });
  }
}

/** Den siste meldingen på frekvensen spilleren lytter på, og hva radioen gjør nå. */
function latest(world: World): { message: Entry | null; status: string } {
  const { frequency, operation } = world.radio;
  if (frequency === operation) {
    const message = operationMessage(world);
    return { message: message && fromOperation(message), status: 'Venter på melding.' };
  }
  if (frequency !== world.coded.frequency) return { message: null, status: 'Bare støy.' };
  if (world.stranger.destroyed) return { message: null, status: 'Fienden er stille.' };
  const message = intercept(world);
  return { message: message && fromEnemy(message), status: 'Venter på signal.' };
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
