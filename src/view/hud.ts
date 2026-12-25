import { fuelForDistance, remainingRange } from '../sim/advance';
import { CONFIG } from '../sim/config';
import { distance } from '../sim/geometry';
import type { GameEvent, GameState } from '../sim/state';
import { formatClock, formatCourse, formatDuration } from './format';
import { signalColor } from './palette';

const NOTICE_MS = 5000;

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Mangler #${id} i index.html`);
  return element as T;
}

export interface HudActions {
  onStop: () => void;
  onSpeed: (speed: number) => void;
  onToggleSignal: (label: string) => void;
}

export interface Panel {
  title: string;
  paragraphs: string[];
  action: string;
  onAction: () => void;
}

export class Hud {
  private readonly range = byId('range');
  private readonly gauge = byId('gauge');
  private readonly fuelFill = byId('fuel-fill');
  private readonly found = byId('found');
  private readonly clock = byId('clock');
  private readonly notice = byId('notice');
  private readonly signals = byId('signals');
  private readonly course = byId('course');
  private readonly stopButton = byId<HTMLButtonElement>('stop');
  private readonly panel = byId<HTMLDialogElement>('panel');
  private readonly speedButtons = [
    ...document.querySelectorAll<HTMLButtonElement>('[data-speed]'),
  ];
  private signalsKey = '';
  private noticeTimer = 0;

  constructor(private readonly actions: HudActions) {
    this.stopButton.addEventListener('click', actions.onStop);
    for (const button of this.speedButtons) {
      button.addEventListener('click', () => actions.onSpeed(Number(button.dataset.speed)));
    }
    // Panelene krever et valg, så Escape og tilbakeknappen lukker dem ikke.
    this.panel.addEventListener('cancel', (e) => e.preventDefault());
  }

  update(state: GameState, speed: number, hiddenSignals: ReadonlySet<string>): void {
    const { vessel } = state;
    const percent = (vessel.fuel / CONFIG.vessel.fuelCapacity) * 100;
    this.range.textContent = `${Math.floor(remainingRange(state))} km`;
    this.fuelFill.style.width = `${percent}%`;
    this.gauge.setAttribute('aria-valuenow', String(Math.round(percent)));
    this.gauge.classList.toggle('low', percent < 25);
    this.found.textContent = `${state.depots.filter((d) => d.discovered).length}/${state.depots.length}`;
    this.clock.textContent = formatClock(state.time);

    this.course.textContent = describeCourse(state);
    this.course.classList.toggle('warning', isOutOfRange(state));
    this.stopButton.disabled = vessel.destination === null;
    for (const button of this.speedButtons) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.speed) === speed));
    }
    this.updateSignals(state, hiddenSignals);
  }

  /** Knappene bygges bare på nytt når noe er endret, ellers mister de trykk og fokus. */
  private updateSignals(state: GameState, hidden: ReadonlySet<string>): void {
    const rows = state.depots
      .filter((d) => d.label !== null)
      .map((d) => ({
        label: d.label!,
        discovered: d.discovered,
        count: state.bearings.filter((b) => b.label === d.label).length,
        shown: !hidden.has(d.label!),
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
    const key = JSON.stringify(rows);
    if (key === this.signalsKey) return;
    this.signalsKey = key;

    const focused = (document.activeElement as HTMLElement | null)?.dataset.signal;
    this.signals.replaceChildren(
      ...rows.map((row) => {
        const button = document.createElement('button');
        const badge = document.createElement('b');
        badge.textContent = row.label;
        button.style.setProperty('--signal', signalColor(row.label));
        button.dataset.signal = row.label;
        button.disabled = row.discovered;
        button.setAttribute('aria-pressed', String(row.shown && !row.discovered));
        const count = `${row.count} ${row.count === 1 ? 'linje' : 'linjer'}`;
        button.append(badge, row.discovered ? 'Funnet' : count);
        button.addEventListener('click', () => this.actions.onToggleSignal(row.label));
        return button;
      }),
    );
    if (rows.length === 0) this.signals.textContent = 'Ingen signaler ennå';
    if (focused) {
      this.signals.querySelector<HTMLElement>(`[data-signal="${focused}"]`)?.focus();
    }
  }

  announce(event: GameEvent): void {
    const text = describeEvent(event);
    if (!text) return;
    this.notice.textContent = text;
    this.notice.classList.add('visible');
    clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(this.hideNotice, NOTICE_MS);
  }

  readonly hideNotice = (): void => this.notice.classList.remove('visible');

  showPanel({ title, paragraphs, action, onAction }: Panel): void {
    byId('panel-title').textContent = title;
    byId('panel-body').replaceChildren(
      ...paragraphs.map((text) => {
        const p = document.createElement('p');
        p.textContent = text;
        return p;
      }),
    );
    const button = byId<HTMLButtonElement>('panel-action');
    button.textContent = action;
    button.onclick = () => {
      this.panel.close();
      onAction();
    };
    if (!this.panel.open) this.panel.showModal();
  }
}

function isOutOfRange(state: GameState): boolean {
  const { position, destination } = state.vessel;
  return destination !== null && distance(position, destination) > remainingRange(state);
}

function describeCourse(state: GameState): string {
  const { position, destination, heading } = state.vessel;
  if (!destination) return 'Ligger stille. Trykk på kartet for å sette kurs.';
  const km = distance(position, destination);
  const lead = `Kurs ${formatCourse(heading)}, ${Math.round(km)} km`;
  if (isOutOfRange(state)) return `${lead}. Tanken rekker ikke fram.`;
  const cost = Math.round((fuelForDistance(km) / CONFIG.vessel.fuelCapacity) * 100);
  const time = formatDuration(km / CONFIG.vessel.speedKmPerMin);
  return `${lead}, ${time}. Bruker ${cost} % av full tank.`;
}

function describeEvent(event: GameEvent): string | null {
  switch (event.type) {
    case 'bearing': {
      const { label, angle } = event.bearing;
      const lead = event.firstContact ? `Nytt signal ${label}` : `Signal ${label}`;
      return `${lead} i retning ${formatCourse(angle)}`;
    }
    case 'discovered':
      return `Depot ${event.label} funnet. Tanken er full.`;
    case 'refueled':
      return `Fylte tanken ved depot ${event.label}`;
    case 'arrived':
      return 'Framme. Skipet ligger stille.';
    case 'stranded':
    case 'won':
      return null;
  }
}
