import { CONFIG } from '../sim/config';
import { bearingTo, distance } from '../sim/geometry';
import { allDepotsFound, contacts, type World, type WorldEvent } from '../sim/world';
import { fitCanvas } from './canvas';
import { Compass } from './compass';
import { drawListeningScope, drawRadarScope } from './drawScope';
import {
  contactName,
  formatAge,
  formatClock,
  formatCourse,
  formatKnots,
  formatMiles,
} from './format';
import { Tabs } from './tabs';

const NOTICE_MS = 5000;
/** Så mange peilinger får plass i lista. */
const LISTED_BEARINGS = 3;
/** Lampa lyser til to radarrunder er gått uten signal. */
const SIGNAL_FRESH = (2 * 360) / CONFIG.radar.degreesPerSecond;

export interface ViewState {
  timeScale: number;
  showBearings: boolean;
}

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Mangler #${id} i index.html`);
  return element as T;
}

export interface HudActions {
  onCourse: (degrees: number) => void;
  onNudge: (degrees: number) => void;
  onSpeed: (knots: number) => void;
  onTimeScale: (scale: number) => void;
  onRadar: () => void;
  onToggleBearings: () => void;
  onRestart: () => void;
  /** Et panel er byttet, og må tegnes. */
  onTab: () => void;
}

export class Hud {
  private readonly heading = byId('heading');
  private readonly speed = byId('speed');
  private readonly clock = byId('clock');
  private readonly ordered = byId('ordered');
  private readonly hint = byId('hint');
  private readonly notice = byId('notice');
  private readonly restart = byId('restart');
  private readonly radarLamp = byId('radar-lamp');
  private readonly radarStatus = byId('radar-status');
  private readonly radarToggle = byId('radar-toggle');
  private readonly contactList = byId('contacts');
  private readonly scope = byId<HTMLCanvasElement>('scope');
  private readonly scopeCtx = this.scope.getContext('2d')!;
  private readonly listeningLamp = byId('listening-lamp');
  private readonly listeningStatus = byId('listening-status');
  private readonly bearingsToggle = byId('bearings-toggle');
  private readonly bearingList = byId('bearings');
  private readonly listeningScope = byId<HTMLCanvasElement>('listening-scope');
  private readonly listeningCtx = this.listeningScope.getContext('2d')!;
  private noticeTimer = 0;
  private readonly compass: Compass;
  private readonly speedButtons: HTMLButtonElement[];
  private readonly timeButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-time]')];

  constructor(actions: HudActions) {
    new Tabs(byId('tabs'), actions.onTab);
    this.radarToggle.addEventListener('click', actions.onRadar);
    this.bearingsToggle.addEventListener('click', actions.onToggleBearings);
    this.restart.addEventListener('click', actions.onRestart);
    this.compass = new Compass(byId('compass'), actions.onCourse);
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-nudge]')) {
      button.addEventListener('click', () => actions.onNudge(Number(button.dataset.nudge)));
    }
    this.speedButtons = CONFIG.speeds.map(({ name, knots }) => {
      const button = document.createElement('button');
      const value = document.createElement('span');
      value.textContent = `${knots} kn`;
      button.dataset.knots = String(knots);
      button.append(name, value);
      button.addEventListener('click', () => actions.onSpeed(knots));
      return button;
    });
    byId('speeds').append(...this.speedButtons);
    for (const button of this.timeButtons) {
      button.addEventListener('click', () => actions.onTimeScale(Number(button.dataset.time)));
    }
  }

  update(world: World, { timeScale, showBearings }: ViewState): void {
    const { vessel } = world;
    this.heading.textContent = formatCourse(vessel.heading);
    this.speed.textContent = formatKnots(vessel.speed);
    this.clock.textContent = formatClock(world.time);
    this.ordered.textContent = formatCourse(vessel.orderedCourse);
    this.compass.update(vessel.orderedCourse, vessel.heading);
    this.hint.hidden = vessel.orderedSpeed > 0 || vessel.speed > 0 || !this.notice.hidden;
    this.restart.hidden = !world.caughtBy && !allDepotsFound(world);
    this.updateRadar(world);
    this.updateListening(world, showBearings);
    for (const button of this.speedButtons) {
      press(button, Number(button.dataset.knots) === vessel.orderedSpeed);
    }
    for (const button of this.timeButtons) {
      press(button, Number(button.dataset.time) === timeScale);
    }
  }

  private updateRadar(world: World): void {
    const { on } = world.radar;
    this.radarLamp.hidden = !on;
    // Skjult panel har ingen størrelse, og trenger ikke tegnes.
    if (this.scope.clientWidth === 0) return;
    this.radarToggle.textContent = on ? 'Slå av radar' : 'Slå på radar';
    press(this.radarToggle, on);
    const { range, exposureRange } = CONFIG.radar;
    this.radarStatus.textContent = on
      ? `Ser ${range} nm, høres på ${exposureRange} nm.`
      : 'Radaren er av.';
    const from = world.vessel.position;
    const rows = contacts(world).map((contact) => {
      const course = formatCourse(bearingTo(from, contact.position));
      const miles = formatMiles(distance(from, contact.position));
      const age = world.time - contact.lastSeen;
      const isOld = contact.kind !== 'depot' && formatAge(age) !== 'nå';
      return row(contactName(contact), `${course}, ${miles}`, isOld ? formatAge(age) : '');
    });
    this.contactList.replaceChildren(...rows);
    fitCanvas(this.scope, this.scopeCtx);
    drawRadarScope(this.scopeCtx, this.scope.clientWidth, world);
  }

  private updateListening(world: World, showBearings: boolean): void {
    const { bearings } = world;
    const last = bearings.at(-1);
    const hearing = last !== undefined && world.time - last.time <= SIGNAL_FRESH;
    this.listeningLamp.hidden = !hearing;
    if (this.listeningScope.clientWidth === 0) return;
    this.listeningStatus.textContent = hearing
      ? 'Hører en fremmed radar. Avstanden er ukjent.'
      : 'Lytter. Ingen radar å høre nå.';
    this.bearingsToggle.textContent = showBearings ? 'Skjul linjer' : 'Vis linjer';
    press(this.bearingsToggle, showBearings);
    this.bearingList.replaceChildren(
      ...bearings
        .slice(-LISTED_BEARINGS)
        .reverse()
        .map((b) => row(formatCourse(b.course), formatAge(world.time - b.time))),
    );
    fitCanvas(this.listeningScope, this.listeningCtx);
    drawListeningScope(this.listeningCtx, this.listeningScope.clientWidth, world);
  }

  announce(event: WorldEvent, world: World): void {
    this.notice.textContent = describe(event, world);
    this.notice.hidden = false;
    clearTimeout(this.noticeTimer);
    // Når spillet er over, blir forklaringen stående.
    if (event.type === 'caught') return;
    this.noticeTimer = window.setTimeout(() => this.clearNotice(), NOTICE_MS);
  }

  clearNotice(): void {
    this.notice.hidden = true;
  }
}

function describe(event: WorldEvent, world: World): string {
  switch (event.type) {
    case 'contact':
      return `Ny kontakt på radaren: K${event.number}`;
    case 'signal':
      return `Fremmed radar i retning ${formatCourse(event.course)}`;
    case 'sighted':
      return `Skip ${event.number} er et fremmed skip. Kom deg unna.`;
    case 'discovered':
      return event.remaining === 0
        ? 'Alle depotene er funnet.'
        : `Depot ${event.number} er funnet. ${event.remaining} igjen.`;
    case 'caught':
      return world.caughtBy === 'heard'
        ? 'Et fremmed skip tok deg igjen. Det hørte radaren din.'
        : 'Et fremmed skip tok deg igjen. Det fikk øye på deg.';
  }
}

function row(title: string, ...details: string[]): HTMLElement {
  const item = document.createElement('li');
  const name = document.createElement('b');
  name.textContent = title;
  item.append(name, details.filter(Boolean).join(', '));
  return item;
}

function press(button: HTMLElement, pressed: boolean): void {
  button.setAttribute('aria-pressed', String(pressed));
}
