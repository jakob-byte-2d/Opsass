import { interceptLog, type Intercept } from '../sim/codes';
import { cellOf, type Cell } from '../sim/grid';
import { isTunedTo, radioStrength } from '../sim/radio';
import type { World } from '../sim/world';
import { formatAge, formatCell, formatFrequency } from './format';
import { Gauge } from './gauge';
import { lineOf } from './radio/chatter';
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
  /** De oppgitte frekvensene. */
  private readonly operation = this.line.querySelector<HTMLElement>('.operation')!;
  private readonly enemy = this.line.querySelector<HTMLElement>('.enemy')!;
  private readonly beacon = this.line.querySelector<HTMLElement>('.beacon')!;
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
    this.signal.update(strength, `${Math.round(strength * 100)}%`);
    showGiven(this.operation, world, world.radio.operation);
    showGiven(this.enemy, world, world.coded.frequency);
    showGiven(this.beacon, world, world.mission.beacon);

    const { message, status } = latest(world);
    this.lineText.textContent = message
      ? `${capital(formatAge(world.time - message.time))}: ${message.text}`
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

/** En av de oppgitte frekvensene. Den lyser når radioen står på den. */
function showGiven(element: HTMLElement, world: World, sender: number): void {
  element.lastElementChild!.textContent = formatFrequency(sender);
  element.classList.toggle('tuned', isTunedTo(world, sender));
}

/** Den siste meldingen på frekvensen spilleren lytter på, og hva radioen gjør nå. */
function latest(world: World): { message: Entry | null; status: string } {
  if (isTunedTo(world, world.radio.operation)) {
    return { message: operationEntries(world)[0] ?? null, status: 'Waiting for a message.' };
  }
  if (isTunedTo(world, world.mission.beacon)) return { message: null, status: beaconStatus(world) };
  if (!isTunedTo(world, world.coded.frequency)) return { message: null, status: 'Static.' };
  const [message] = interceptLog(world);
  return { message: message ? fromEnemy(message) : null, status: 'Waiting for a signal.' };
}

function beaconStatus(world: World): string {
  if (world.mission.aboardAt !== null) return 'The beacon is off. The soldier is on board.';
  const strength = radioStrength(world);
  if (strength === 0) return 'No beacon in range. Fly closer to the search area.';
  return `Beacon heard at ${Math.round(strength * 100)}%. It gets stronger as you get closer.`;
}

/** Meldingene fra begge sider, nyeste først. */
function entries(world: World): Entry[] {
  return [...operationEntries(world), ...interceptLog(world).map(fromEnemy)].sort(
    (a, b) => b.time - a.time,
  );
}

function operationEntries(world: World): Entry[] {
  const seen = world.radio.log.map(({ time, cell }) => ({ text: `Enemy seen at ${formatCell(cell)}`, time, cell }));
  return [order(world), ...seen].sort((a, b) => b.time - a.time);
}

/** Ordren blir stående i loggen så lenge den gjelder. */
function order({ mission }: World): Entry {
  const { search, beacon, base, aboardAt } = mission;
  if (aboardAt !== null) return { text: 'Well done. Bring the soldier back to base.', time: aboardAt, cell: cellOf(base) };
  const cell = cellOf(search.center);
  return {
    text: `Soldier missing near ${formatCell(cell)}. Beacon on ${formatFrequency(beacon)}.`,
    time: 0,
    cell,
  };
}

function fromEnemy({ cipher, message, time }: Intercept): Entry {
  if (!message) return { text: `Encrypted: ${cipher}`, time, cell: null };
  return { text: lineOf(message), time, cell: message.cell };
}

function capital(text: string): string {
  return text[0].toUpperCase() + text.slice(1);
}
