import { CONFIG } from '../sim/config';
import type { Vessel } from '../sim/vessel';
import { attachSlide, part } from './slide';

/** Så mange knop dekker håndtaket til hver side. */
const HANDLE_KNOTS = 16;
/** Et drag velger farten i steg på så mange knop. */
const DRAG_STEP = 5;

/**
 * Fartsspaken. Et trykk velger nærmeste trinn, og et drag velger farten i steg på 5 knop.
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
      mark.append(name);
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

    attachSlide(element, this.track, {
      onDrag: (share) => onSpeed(Math.round((share * CONFIG.fullSpeed) / DRAG_STEP) * DRAG_STEP),
      onTap: (share) => onSpeed(nearestStep(share * CONFIG.fullSpeed)),
      onStep: (step) => onSpeed(this.ordered + step * DRAG_STEP),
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
    this.element.setAttribute('aria-valuetext', `${orderedSpeed} knots`);
  }
}

function percent(knots: number): string {
  return `${(knots / CONFIG.fullSpeed) * 100}%`;
}

function nearestStep(knots: number): number {
  return CONFIG.speeds.reduce((best, step) =>
    Math.abs(step.knots - knots) < Math.abs(best.knots - knots) ? step : best,
  ).knots;
}
