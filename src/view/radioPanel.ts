import { intercept } from '../sim/codes';
import { CONFIG } from '../sim/config';
import { cellCorner, type Cell } from '../sim/grid';
import type { MarkKind } from '../sim/marks';
import { operationMessage, radioStrength } from '../sim/radio';
import type { Point } from '../sim/geometry';
import type { World } from '../sim/world';
import { formatAge, formatCell, formatFrequency } from './format';

/** Så nær en oppgitt frekvens, i kHz, hopper skyveren til den. Ellers er den vrien å treffe. */
const SNAP = 200;
const FLASH_MS = 4000;

/** Det den siste meldingen peker på, hvis den gir en hel rute. */
interface Spot {
  kind: MarkKind;
  position: Point;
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
  private given: number[] = [];
  private spot: Spot | null = null;
  private flashTimer = 0;

  constructor(onTune: (frequency: number) => void, onMark: (position: Point, kind: MarkKind) => void) {
    const { minFrequency, maxFrequency, step } = CONFIG.radio;
    Object.assign(this.slider, { min: minFrequency, max: maxFrequency, step });
    this.slider.addEventListener('input', () => {
      const value = Number(this.slider.value);
      onTune(this.given.find((other) => Math.abs(other - value) <= SNAP) ?? value);
    });
    this.message.addEventListener('click', () => {
      if (this.spot) onMark(this.spot.position, this.spot.kind);
    });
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
    for (const [element, own] of [[this.operation, operation], [this.enemy, enemy]] as const) {
      element.lastElementChild!.textContent = formatFrequency(own);
      element.classList.toggle('tuned', own === frequency);
      const { minFrequency, maxFrequency } = CONFIG.radio;
      const share = (own - minFrequency) / (maxFrequency - minFrequency);
      this.root.style.setProperty(`--${element.classList[0]}`, String(share));
    }

    const { text, spot } = read(world);
    this.message.textContent = text;
    this.message.disabled = spot === null;
    this.spot = spot;
  }

  /** En ny melding lyser opp, så den ikke trenger å dekke kartet. */
  flash(): void {
    this.message.classList.add('new');
    clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => this.message.classList.remove('new'), FLASH_MS);
  }

  private find<T extends HTMLElement>(selector: string): T {
    return this.root.querySelector<T>(selector)!;
  }
}

/** Meldingen som hører til frekvensen spilleren lytter på. */
function read(world: World): { text: string; spot: Spot | null } {
  const { frequency, operation } = world.radio;
  const age = (time: number) => formatAge(world.time - time);
  if (frequency === operation) {
    const message = operationMessage(world);
    if (!message) return { text: 'Venter på melding.', spot: null };
    const { kind, time, column, row } = message;
    const what = kind === 'depot' ? 'Depot' : 'Fiende sett';
    const cell = column === null || row === null ? null : { column, row };
    return {
      text: `${what} i ${formatCell(column, row)}, ${age(time)}`,
      spot: cell && { kind: kind === 'depot' ? 'depot' : 'vessel', position: center(cell) },
    };
  }
  if (frequency !== world.coded.frequency) return { text: 'Bare støy.', spot: null };
  if (world.stranger.destroyed) return { text: 'Fienden er stille.', spot: null };
  const message = intercept(world);
  if (!message) return { text: 'Venter på signal.', spot: null };
  const { cipher, position, target, time } = message;
  if (!position) return { text: `Kryptert: ${cipher}`, spot: null };
  const goal = target ? `, skal til ${formatCell(target.column, target.row)}` : '';
  return {
    text: `Fiende i ${formatCell(position.column, position.row)}${goal}, ${age(time)}`,
    spot: { kind: 'vessel', position: center(position) },
  };
}

function center(cell: Cell): Point {
  const corner = cellCorner(cell);
  const half = CONFIG.grid.cellSize / 2;
  return { x: corner.x + half, y: corner.y + half };
}
