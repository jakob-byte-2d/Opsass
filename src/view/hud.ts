import { CONFIG } from '../sim/config';
import { bearingTo, distance } from '../sim/geometry';
import { contacts, type World, type WorldEvent } from '../sim/world';
import { fitCanvas } from './canvas';
import { Compass } from './compass';
import { drawScope } from './drawScope';
import { contactName, formatClock, formatCourse, formatKnots, formatMiles } from './format';
import { Tabs } from './tabs';

const NOTICE_MS = 5000;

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
  private noticeTimer = 0;
  private readonly compass: Compass;
  private readonly speedButtons: HTMLButtonElement[];
  private readonly timeButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-time]')];

  constructor(actions: HudActions) {
    new Tabs(byId('tabs'), actions.onTab);
    this.radarToggle.addEventListener('click', actions.onRadar);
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

  update(world: World, timeScale: number): void {
    const { vessel } = world;
    this.heading.textContent = formatCourse(vessel.heading);
    this.speed.textContent = formatKnots(vessel.speed);
    this.clock.textContent = formatClock(world.time);
    this.ordered.textContent = formatCourse(vessel.orderedCourse);
    this.compass.update(vessel.orderedCourse, vessel.heading);
    this.hint.hidden = vessel.orderedSpeed > 0 || vessel.speed > 0 || !this.notice.hidden;
    this.restart.hidden = !world.depots.every((d) => d.discovered);
    this.updateRadar(world);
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
      ? `Ser ${range} nm. Kan høres på ${exposureRange} nm.`
      : 'Radaren er av.';
    const from = world.vessel.position;
    const rows = contacts(world).map((contact) => {
      const item = document.createElement('li');
      const name = document.createElement('b');
      name.textContent = contactName(contact);
      const course = formatCourse(bearingTo(from, contact.position));
      const miles = formatMiles(distance(from, contact.position));
      item.append(name, `${course}, ${miles}`);
      return item;
    });
    this.contactList.replaceChildren(...rows);
    fitCanvas(this.scope, this.scopeCtx);
    drawScope(this.scopeCtx, this.scope.clientWidth, world);
  }

  announce(event: WorldEvent): void {
    this.notice.textContent = describe(event);
    this.notice.hidden = false;
    clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => this.clearNotice(), NOTICE_MS);
  }

  clearNotice(): void {
    this.notice.hidden = true;
  }
}

function describe(event: WorldEvent): string {
  if (event.type === 'contact') return `Ny kontakt på radaren: K${event.number}`;
  if (event.remaining === 0) return 'Alle depotene er funnet.';
  return `Depot ${event.number} er funnet. ${event.remaining} igjen.`;
}

function press(button: HTMLElement, pressed: boolean): void {
  button.setAttribute('aria-pressed', String(pressed));
}
