import { fitCanvas } from './canvas';
import { DRAG_START } from './slide';

/** Hvor fort skiva ruller på plass. Høyere er raskere. */
const ROLL = 12;

/** En verdi til, som velges ved å dra opp og ned på skalaen. */
export interface Lift {
  min: number;
  max: number;
  step: number;
  value: number;
}

/** Så langt må fingeren dras opp for å gå fra den minste til den største verdien, i piksler. */
const LIFT_LENGTH = 200;

export interface RollingOptions {
  /** Så mye av skalaen synes om gangen. */
  span: number;
  /** Så brede blir enhetene høyst, i piksler, på en stor skjerm. */
  maxScale: number;
  /** Trinnene til piltastene og til Page Up og Page Down. */
  steps: [small: number, large: number];
  onValue: (value: number) => void;
  onLift?: (value: number) => void;
}

interface Drag {
  id: number;
  from: { x: number; y: number };
  value: number;
  lifted: number;
  /** Et drag låses til én retning, så det andre tallet ikke endres ved et uhell. */
  axis: 'x' | 'y' | null;
}

/**
 * En skala som rulles sidelengs under et fast merke i midten. Den følger fingeren, og et trykk på
 * et sted på skalaen ruller den dit.
 */
export abstract class RollingScale {
  protected readonly ctx: CanvasRenderingContext2D;
  private readonly canvas = document.createElement('canvas');
  /** Verdien som er valgt. */
  protected value = 0;
  /** Verdien som står i midten akkurat nå. */
  protected shown = 0;
  /** Bare satt når skalaen også har en verdi som velges opp og ned. */
  protected lift: Lift | null = null;
  private drag: Drag | null = null;
  private rolledAt: number | null = null;

  constructor(
    protected readonly element: HTMLElement,
    private readonly options: RollingOptions,
  ) {
    this.ctx = this.canvas.getContext('2d')!;
    element.append(this.canvas);
    const { onValue, onLift, steps } = options;
    // Uten dette tolker nettleseren draget som et sveip og svelger neste trykk på en knapp.
    element.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    element.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || this.drag) return;
      element.setPointerCapture(e.pointerId);
      this.drag = {
        id: e.pointerId,
        from: { x: e.clientX, y: e.clientY },
        value: this.shown,
        lifted: this.lift?.value ?? 0,
        axis: null,
      };
    });
    element.addEventListener('pointermove', (e) => {
      const { drag } = this;
      if (drag?.id !== e.pointerId) return;
      const [right, up] = [e.clientX - drag.from.x, drag.from.y - e.clientY];
      if (!drag.axis) {
        if (this.lift && Math.abs(up) > Math.abs(right)) {
          if (Math.abs(up) >= DRAG_START) drag.axis = 'y';
        } else if (Math.abs(right) >= DRAG_START) drag.axis = 'x';
      }
      if (drag.axis === 'y' && this.lift) {
        const { min, max } = this.lift;
        onLift?.(this.boundLift(drag.lifted + (up / LIFT_LENGTH) * (max - min)));
      }
      if (drag.axis !== 'x') return;
      // Skalaen følger fingeren, så et drag mot venstre gir en høyere verdi.
      this.shown = this.bound(drag.value - right / this.scale);
      onValue(this.shown);
      this.redraw();
    });
    element.addEventListener('pointerup', (e) => {
      const { drag } = this;
      if (drag?.id !== e.pointerId) return;
      this.drag = null;
      if (!drag.axis) {
        const box = element.getBoundingClientRect();
        onValue(this.bound(this.shown + (e.clientX - box.left - box.width / 2) / this.scale));
      }
      this.roll();
    });
    element.addEventListener('pointercancel', () => {
      this.drag = null;
      this.roll();
    });
    element.addEventListener('keydown', (e) => {
      const [small, large] = steps;
      const lifts = { ArrowUp: 1, ArrowDown: -1 }[e.key];
      if (this.lift && lifts !== undefined) {
        e.preventDefault();
        onLift?.(this.boundLift(this.lift.value + lifts * this.lift.step));
        return;
      }
      const step = {
        ArrowRight: small,
        ArrowUp: small,
        ArrowLeft: -small,
        ArrowDown: -small,
        PageUp: large,
        PageDown: -large,
      }[e.key];
      if (step === undefined) return;
      e.preventDefault();
      onValue(this.bound(this.value + step));
    });
  }

  /** Tegner skalaen med `shown` midt i bredden. */
  protected abstract draw(width: number, height: number): void;
  /** Holder verdien på skalaen. */
  protected abstract bound(value: number): number;
  /** Veien fra en verdi til en annen. */
  protected abstract between(from: number, to: number): number;

  protected show(value: number): void {
    this.value = value;
    this.redraw();
    this.roll();
  }

  private boundLift(value: number): number {
    const { min, max, step } = this.lift!;
    return Math.min(max, Math.max(min, min + Math.round((value - min) / step) * step));
  }

  /** Piksler per enhet. */
  protected get scale(): number {
    return Math.min(this.options.maxScale, this.element.clientWidth / this.options.span);
  }

  /** Ruller på plass når verdien er satt et annet sted enn på skalaen. */
  private roll(): void {
    if (this.drag || this.rolledAt !== null || this.shown === this.value) return;
    this.rolledAt = performance.now();
    const step = (now: number) => {
      const seconds = Math.max(0, now - this.rolledAt!) / 1000;
      this.rolledAt = now;
      const left = this.between(this.shown, this.value);
      const isStill =
        Math.abs(left) * this.scale < 0.5 || matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (this.drag || isStill) {
        this.rolledAt = null;
        if (!this.drag) this.shown = this.value;
      } else {
        this.shown = this.bound(this.shown + left * (1 - Math.exp(-ROLL * seconds)));
        requestAnimationFrame(step);
      }
      this.redraw();
    };
    requestAnimationFrame(step);
  }

  private redraw(): void {
    const { canvas, ctx } = this;
    fitCanvas(canvas, ctx);
    const { clientWidth: width, clientHeight: height } = canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    this.draw(width, height);
  }
}
