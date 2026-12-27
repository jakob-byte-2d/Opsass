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
  /** Topplinja viser den ikke når varselet er over. */
  isLogOnly?: boolean;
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
    // Operasjonen og fienden høres hele tiden. Hjulet er bare for nødsenderen.
    showGiven(this.operation, world.radio.operation, true);
    showGiven(this.enemy, world.coded.frequency, true);
    showGiven(this.beacon, world.mission.beacon, isTunedTo(world, world.mission.beacon));

    this.entries = entries(world);
    const message = this.entries.find((entry) => !entry.isLogOnly)!;
    this.lineText.textContent = `${capital(formatAge(world.time - message.time))}: ${message.text}`;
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

/** En av de oppgitte frekvensene. Den lyser når den høres. */
function showGiven(element: HTMLElement, sender: number, isHeard: boolean): void {
  element.lastElementChild!.textContent = formatFrequency(sender);
  element.classList.toggle('tuned', isHeard);
}

/** Meldingene fra begge sider, nyeste først. */
function entries(world: World): Entry[] {
  return [...operationEntries(world), ...interceptLog(world).map(fromEnemy)].sort(
    (a, b) => b.time - a.time,
  );
}

export function contactText(cell: Cell): string {
  return `Radar picked up an enemy ship at ${formatCell(cell)}`;
}

function operationEntries(world: World): Entry[] {
  const contacts = world.contacts.map(({ time, cell }) => ({ text: contactText(cell), time, cell, isLogOnly: true }));
  return [order(world), ...contacts];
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
  // Koden sier ikke noe uten nøkkel.
  if (!message) return { text: `Encrypted: ${cipher}`, time, cell: null, isLogOnly: true };
  return { text: lineOf(message), time, cell: message.cell };
}

function capital(text: string): string {
  return text[0].toUpperCase() + text.slice(1);
}
