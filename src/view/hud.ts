import { CONFIG } from '../sim/config';
import type { Vessel } from '../sim/vessel';
import { Compass } from './compass';
import { formatClock, formatCourse, formatKnots } from './format';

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
}

export class Hud {
  private readonly heading = byId('heading');
  private readonly speed = byId('speed');
  private readonly clock = byId('clock');
  private readonly ordered = byId('ordered');
  private readonly hint = byId('hint');
  private readonly compass: Compass;
  private readonly speedButtons: HTMLButtonElement[];
  private readonly timeButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-time]')];

  constructor(actions: HudActions) {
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

  update(vessel: Vessel, seconds: number, timeScale: number): void {
    this.heading.textContent = formatCourse(vessel.heading);
    this.speed.textContent = formatKnots(vessel.speed);
    this.clock.textContent = formatClock(seconds);
    this.ordered.textContent = formatCourse(vessel.orderedCourse);
    this.compass.update(vessel.orderedCourse, vessel.heading);
    this.hint.hidden = vessel.orderedSpeed > 0 || vessel.speed > 0;
    for (const button of this.speedButtons) {
      press(button, Number(button.dataset.knots) === vessel.orderedSpeed);
    }
    for (const button of this.timeButtons) {
      press(button, Number(button.dataset.time) === timeScale);
    }
  }
}

function press(button: HTMLButtonElement, pressed: boolean): void {
  button.setAttribute('aria-pressed', String(pressed));
}
