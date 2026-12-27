import { CONFIG } from '../sim/config';
import { formatFrequency } from './format';
import { PALETTE } from './palette';
import { RollingScale } from './rollingScale';

const { minFrequency, maxFrequency, tuneStep } = CONFIG.radio;
/** Avstanden mellom strekene og mellom tallene, i kHz. */
const TICK = 50;
const NUMBER = 200;

/** Hjulet spilleren dreier for å stille inn radioen. Den gule nåla står stille over skalaen. */
export class TuningWheel extends RollingScale {
  constructor(element: HTMLElement, onTune: (frequency: number) => void) {
    super(element, { span: 1200, maxScale: 0.35, steps: [tuneStep, 100], onValue: onTune });
    element.setAttribute('aria-valuemin', String(minFrequency));
    element.setAttribute('aria-valuemax', String(maxFrequency));
  }

  update(frequency: number): void {
    this.element.setAttribute('aria-valuenow', String(frequency));
    this.element.setAttribute('aria-valuetext', `${formatFrequency(frequency)} MHz`);
    this.show(frequency);
  }

  protected bound(frequency: number): number {
    return Math.min(maxFrequency, Math.max(minFrequency, frequency));
  }

  protected between(from: number, to: number): number {
    return to - from;
  }

  protected draw(width: number, height: number): void {
    const { ctx, scale, shown } = this;
    const middle = width / 2;
    const first = Math.max(minFrequency, Math.ceil((shown - middle / scale) / TICK - 1) * TICK);
    const last = Math.min(maxFrequency, shown + middle / scale + TICK);
    ctx.font = '13px B612, system-ui, sans-serif';
    ctx.fillStyle = PALETTE.tape;
    for (let mark = first; mark <= last; mark += TICK) {
      const x = middle + (mark - shown) * scale;
      const isNumber = mark % NUMBER === 0;
      const tall = isNumber ? 14 : mark % 100 === 0 ? 10 : 5;
      ctx.fillRect(x - 0.75, height - tall, 1.5, tall);
      if (isNumber) ctx.fillText(formatFrequency(mark), x, height - 24);
    }
    ctx.fillStyle = PALETTE.beam;
    ctx.fillRect(middle - 1.5, 0, 3, height);
  }
}
