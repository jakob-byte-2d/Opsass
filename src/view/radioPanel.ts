import { intercept, interceptLog, type Intercept } from '../sim/codes';
import type { Cell } from '../sim/grid';
import { isTunedTo, operationLog, operationMessage, radioStrength, type RadioMessage } from '../sim/radio';
import type { World } from '../sim/world';
import { formatAge, formatCell, formatFrequency } from './format';
import { Gauge } from './gauge';
import { TuningWheel } from './tuningWheel';

const FLASH_MS = 4000;

/** En melding slik den vises, og ruta den gjelder når den er hel. */
interface Entry {
  text: string;
  time: number;
  cell: Cell | null;
}

interface RadioActions {
  onTune: (frequency: number) => void;
  /** Viser ruta en melding gjelder. */
  onShow: (cell: Cell) => void;
  /** Spilleren trykker på topplinja. */
  onOpen: () => void;
}

/** Radioen: fanen med hjul og logg, og siste melding i topplinja. */
export class RadioPanel {
  private readonly root = document.querySelector<HTMLElement>('#panel-radio')!;
  private readonly wheel: TuningWheel;
  private readonly signal = new Gauge(this.root.querySelector('.gauge')!);
  private readonly log = this.root.querySelector('.log')!;
  private readonly line = document.querySelector<HTMLButtonElement>('#messages')!;
  private readonly lineText = this.line.querySelector('#radio-message')!;
  /** De to oppgitte frekvensene. */
  private readonly operation = this.line.querySelector<HTMLElement>('.operation')!;
  private readonly enemy = this.line.querySelector<HTMLElement>('.enemy')!;
  private readonly rows: { button: HTMLButtonElement; title: Element; age: Element }[] = [];
  private entries: Entry[] = [];
  private flashTimer = 0;

  constructor(private readonly actions: RadioActions) {
    this.wheel = new TuningWheel(this.root.querySelector('.wheel')!, actions.onTune);
    this.line.addEventListener('click', actions.onOpen);
  }

  update(world: World): void {
    this.wheel.update(world.radio.frequency);
    const strength = radioStrength(world);
    this.signal.update(strength, `${Math.round(strength * 100)} %`);
    showGiven(this.operation, world, world.radio.operation);
    showGiven(this.enemy, world, world.coded.frequency);

    const { message, status } = latest(world);
    this.lineText.textContent = message
      ? `${message.text}, ${formatAge(world.time - message.time)}`
      : status;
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

  /** Radene gjenbrukes, så et trykk ikke går tapt når alderen på en melding endres. */
  private showLog(world: World): void {
    while (this.rows.length < this.entries.length) this.addRow(this.rows.length);
    this.rows.forEach(({ button, title, age }, i) => {
      const entry = this.entries[i];
      button.hidden = !entry;
      if (!entry) return;
      title.textContent = entry.text;
      age.textContent = formatAge(world.time - entry.time);
      button.disabled = entry.cell === null;
    });
  }

  /** Et trykk på en melding viser ruta på kartet, men merker den ikke. */
  private addRow(index: number): void {
    const [button, title, age] = [
      document.createElement('button'),
      document.createElement('b'),
      document.createElement('span'),
    ];
    button.append(title, age);
    button.addEventListener('click', () => {
      const cell = this.entries[index]?.cell;
      if (cell) this.actions.onShow(cell);
    });
    this.log.append(button);
    this.rows.push({ button, title, age });
  }
}

/** En av de to oppgitte frekvensene. Den lyser når radioen står på den. */
function showGiven(element: HTMLElement, world: World, sender: number): void {
  element.lastElementChild!.textContent = formatFrequency(sender);
  element.classList.toggle('tuned', isTunedTo(world, sender));
}

/** Den siste meldingen på frekvensen spilleren lytter på, og hva radioen gjør nå. */
function latest(world: World): { message: Entry | null; status: string } {
  if (isTunedTo(world, world.radio.operation)) {
    const message = operationMessage(world);
    return { message: message && fromOperation(message), status: 'Venter på melding.' };
  }
  if (!isTunedTo(world, world.coded.frequency)) return { message: null, status: 'Bare støy.' };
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
  if (done) return { text: `Depot i ${where} er funnet`, time, cell: null };
  const cell = column === null || row === null ? null : { column, row };
  return {
    text: `${kind === 'depot' ? 'Depot' : 'Fiende sett'} i ${where}`,
    time,
    cell,
  };
}

function fromEnemy({ cipher, position, target, time }: Intercept): Entry {
  if (!position) return { text: `Kryptert: ${cipher}`, time, cell: null };
  const goal = target ? `, skal til ${formatCell(target.column, target.row)}` : '';
  return {
    text: `Fiende i ${formatCell(position.column, position.row)}${goal}`,
    time,
    cell: position,
  };
}
