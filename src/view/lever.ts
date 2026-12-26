import { CONFIG } from '../sim/config';
import type { Vessel } from '../sim/vessel';

/** Så langt må fingeren flytte seg før et trykk blir til et drag. */
const DRAG_START = 6;
/** Så mange knop dekker håndtaket til hver side. */
const HANDLE_KNOTS = 4;

/**
 * Fartsspaken. Et trykk velger nærmeste trinn, og et drag velger enhver hel knop.
 * Håndtaket er farten spilleren har valgt, og søylen er farten skipet har nå.
 */
export class SpeedLever {
  private readonly track = part('track');
  private readonly actual = part('actual');
  private readonly blocked = part('blocked');
  private readonly handle = part('handle');
  private readonly value = document.createElement('b');
  private readonly marks: { knots: number; element: HTMLElement }[];
  private ordered = 0;

  constructor(
    private readonly element: HTMLElement,
    onSpeed: (knots: number) => void,
  ) {
    this.marks = CONFIG.speeds.map(({ name, knots }) => {
      const mark = part('mark');
      const speed = document.createElement('small');
      speed.textContent = `${knots}`;
      mark.append(name, speed);
      mark.style.bottom = percent(knots);
      return { knots, element: mark };
    });
    this.handle.append(this.value);
    this.track.append(
      this.actual,
      this.blocked,
      ...this.marks.map((m) => m.element),
      this.handle,
    );
    element.append(this.track);
    element.setAttribute('aria-valuemax', String(CONFIG.fullSpeed));

    // Uten dette tolker nettleseren draget som et sveip og svelger neste trykk på en knapp.
    element.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    let grabbed: { id: number; y: number; dragging: boolean } | null = null;
    element.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || grabbed) return;
      grabbed = { id: e.pointerId, y: e.clientY, dragging: false };
      element.setPointerCapture(e.pointerId);
    });
    element.addEventListener('pointermove', (e) => {
      if (e.pointerId !== grabbed?.id) return;
      if (Math.abs(e.clientY - grabbed.y) >= DRAG_START) grabbed.dragging = true;
      if (grabbed.dragging) onSpeed(Math.round(this.knotsAt(e.clientY)));
    });
    element.addEventListener('pointerup', (e) => {
      if (e.pointerId !== grabbed?.id) return;
      if (!grabbed.dragging) onSpeed(nearestStep(this.knotsAt(e.clientY)));
      grabbed = null;
    });
    element.addEventListener('pointercancel', (e) => {
      if (e.pointerId === grabbed?.id) grabbed = null;
    });
    element.addEventListener('keydown', (e) => {
      const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
      if (step === undefined) return;
      e.preventDefault();
      onSpeed(this.ordered + step);
    });
  }

  update({ orderedSpeed, speed, maxSpeed }: Vessel): void {
    this.ordered = orderedSpeed;
    this.handle.style.bottom = percent(orderedSpeed);
    this.value.textContent = `${orderedSpeed}`;
    this.actual.style.height = percent(speed);
    // Et skadet skip når ikke full fart.
    this.blocked.style.height = percent(CONFIG.fullSpeed - maxSpeed);
    for (const { knots, element } of this.marks) {
      const gap = Math.abs(knots - orderedSpeed);
      element.classList.toggle('chosen', gap === 0);
      element.classList.toggle('covered', gap > 0 && gap < HANDLE_KNOTS);
    }
    this.element.setAttribute('aria-valuenow', String(orderedSpeed));
    this.element.setAttribute('aria-valuetext', `${orderedSpeed} knop`);
  }

  private knotsAt(clientY: number): number {
    const box = this.track.getBoundingClientRect();
    const share = (box.bottom - clientY) / box.height;
    return Math.min(1, Math.max(0, share)) * CONFIG.fullSpeed;
  }
}

function part(name: string): HTMLElement {
  const element = document.createElement('div');
  element.className = name;
  return element;
}

function percent(knots: number): string {
  return `${(knots / CONFIG.fullSpeed) * 100}%`;
}

function nearestStep(knots: number): number {
  return CONFIG.speeds.reduce((best, step) =>
    Math.abs(step.knots - knots) < Math.abs(best.knots - knots) ? step : best,
  ).knots;
}
