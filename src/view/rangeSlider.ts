export interface RangeOptions {
  min: number;
  max: number;
  step: number;
  /** Strekene på skalaen. */
  ticks: number[];
  /** Strekene som har tall. */
  numbers: number[];
  /** Tallene på en skala under sporet, når verdien også betyr noe annet. */
  below?: (value: number) => number;
  /** Det skjermlesere leser opp. */
  describe: (value: number) => string;
  onValue: (value: number) => void;
}

/** Vannrett skyver for én avstand, med en skala langs sporet i stedet for et tall. */
export class RangeSlider {
  private readonly input: HTMLInputElement;

  constructor(
    element: HTMLElement,
    private readonly options: RangeOptions,
  ) {
    const { min, max, step, below, onValue } = options;
    this.input = element.querySelector('input')!;
    Object.assign(this.input, { min, max, step });
    this.input.addEventListener('input', () => onValue(Number(this.input.value)));
    this.input.before(this.scale((value) => value));
    if (below) this.input.after(this.scale(below));
  }

  update(value: number): void {
    this.input.value = String(value);
    this.input.setAttribute('aria-valuetext', this.options.describe(value));
  }

  private scale(read: (value: number) => number): HTMLElement {
    const { min, max, ticks, numbers } = this.options;
    const scale = document.createElement('div');
    scale.className = 'scale';
    scale.ariaHidden = 'true';
    for (const value of ticks) {
      const mark = document.createElement('i');
      mark.style.setProperty('--share', String((value - min) / (max - min)));
      if (numbers.includes(value)) mark.textContent = String(read(value));
      scale.append(mark);
    }
    return scale;
  }
}
