import { attachSlide, part } from './slide';

export interface ValueRange {
  min: number;
  max: number;
  step: number;
  /** Enheten leses opp av skjermlesere. */
  unit: string;
}

/** Loddrett skyver for ett tall. Høyest er øverst, og tallet står på håndtaket. */
export class ValueSlider {
  private readonly filled = part('actual');
  private readonly handle = part('handle');
  private value = 0;

  constructor(
    private readonly element: HTMLElement,
    private readonly range: ValueRange,
    onValue: (value: number) => void,
  ) {
    const { min, max, step } = range;
    const track = part('track');
    track.append(this.filled, this.handle);
    element.append(track);
    element.setAttribute('aria-valuemin', String(min));
    element.setAttribute('aria-valuemax', String(max));
    const choose = (share: number) =>
      onValue(min + Math.round((share * (max - min)) / step) * step);
    attachSlide(element, track, {
      onDrag: choose,
      onTap: choose,
      onStep: (steps) => onValue(this.value + steps * step),
    });
  }

  update(value: number): void {
    const { min, max, unit } = this.range;
    this.value = value;
    const height = `${((value - min) / (max - min)) * 100}%`;
    this.filled.style.height = height;
    this.handle.style.bottom = height;
    this.handle.textContent = String(value);
    this.element.setAttribute('aria-valuenow', String(value));
    this.element.setAttribute('aria-valuetext', `${value} ${unit}`);
  }
}
