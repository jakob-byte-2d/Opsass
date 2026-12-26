import { attachSlide, part } from './slide';

/** Skyver for avstand i nautiske mil. Lengst unna er øverst. */
export class DistanceSlider {
  private readonly filled = part('actual');
  private readonly handle = part('handle');
  private miles = 0;

  constructor(
    private readonly element: HTMLElement,
    private readonly min: number,
    private readonly max: number,
    stepSize: number,
    onDistance: (miles: number) => void,
  ) {
    const track = part('track');
    track.append(this.filled, this.handle);
    element.append(track);
    element.setAttribute('aria-valuemin', String(min));
    element.setAttribute('aria-valuemax', String(max));
    const choose = (share: number) => onDistance(Math.round(min + share * (max - min)));
    attachSlide(element, track, {
      onDrag: choose,
      onTap: choose,
      onStep: (step) => onDistance(this.miles + step * stepSize),
    });
  }

  update(miles: number): void {
    this.miles = miles;
    const height = `${((miles - this.min) / (this.max - this.min)) * 100}%`;
    this.filled.style.height = height;
    this.handle.style.bottom = height;
    this.handle.textContent = String(miles);
    this.element.setAttribute('aria-valuenow', String(miles));
    this.element.setAttribute('aria-valuetext', `${miles} nautiske mil`);
  }
}
