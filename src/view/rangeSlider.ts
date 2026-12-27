export interface RangeOptions {
  min: number;
  max: number;
  step: number;
  /** Teksten over sporet, som `Flyr 20 nm`. */
  describe: (value: number) => string;
  onValue: (value: number) => void;
}

/** Vannrett skyver for én avstand, med verdien skrevet over sporet. */
export class RangeSlider {
  private readonly input: HTMLInputElement;
  private readonly label: HTMLElement;

  constructor(
    element: HTMLElement,
    private readonly options: RangeOptions,
  ) {
    const { min, max, step, onValue } = options;
    this.input = element.querySelector('input')!;
    this.label = element.querySelector('span')!;
    Object.assign(this.input, { min, max, step });
    this.input.addEventListener('input', () => onValue(Number(this.input.value)));
  }

  update(value: number): void {
    const text = this.options.describe(value);
    this.input.value = String(value);
    this.input.setAttribute('aria-valuetext', text);
    this.label.textContent = text;
  }
}
