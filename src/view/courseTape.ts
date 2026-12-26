import { normalizeCourse, turnBetween } from '../sim/geometry';
import { fitCanvas } from './canvas';
import { formatCourse } from './format';
import { PALETTE } from './palette';
import { DRAG_START } from './slide';

/** Så mange grader synes om gangen. */
const SPAN = 120;
/** Så brede blir gradene høyst, i piksler, på en stor skjerm. */
const MAX_SCALE = 4;
/** Halve bredden på feltet med valgt kurs. */
const BOX = 29;
/** Hvor fort skiva ruller på plass. Høyere er raskere. */
const ROLL = 12;
const LETTERS: Record<number, string> = { 0: 'N', 90: 'Ø', 180: 'S', 270: 'V' };

/**
 * En lang gradeskive som ligger over fanene. Valgt kurs står i midten, og spilleren ruller skiva
 * sidelengs for å velge en ny. Den lille pila viser hvor baugen peker, og når midten når svingen
 * er ferdig.
 */
export class CourseTape {
  private readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private course = 0;
  private heading = 0;
  /** Kursen som står i midten av skiva akkurat nå. */
  private shown = 0;
  private drag: { id: number; from: number; course: number; moved: boolean } | null = null;
  private rolledAt: number | null = null;

  constructor(
    private readonly element: HTMLElement,
    private readonly onCourse: (degrees: number) => void,
  ) {
    element.append(this.canvas);
    // Uten dette tolker nettleseren draget som et sveip og svelger neste trykk på en knapp.
    element.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    element.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || this.drag) return;
      element.setPointerCapture(e.pointerId);
      this.drag = { id: e.pointerId, from: e.clientX, course: this.shown, moved: false };
    });
    element.addEventListener('pointermove', (e) => {
      const { drag } = this;
      if (drag?.id !== e.pointerId) return;
      const moved = e.clientX - drag.from;
      if (Math.abs(moved) >= DRAG_START) drag.moved = true;
      if (!drag.moved) return;
      // Skiva følger fingeren, så et drag mot venstre gir en kurs lenger mot styrbord.
      this.shown = normalizeCourse(drag.course - moved / this.scale);
      this.onCourse(this.shown);
      this.draw();
    });
    element.addEventListener('pointerup', (e) => {
      const { drag } = this;
      if (drag?.id !== e.pointerId) return;
      this.drag = null;
      if (!drag.moved) {
        const box = element.getBoundingClientRect();
        this.onCourse(this.shown + (e.clientX - box.left - box.width / 2) / this.scale);
      }
      this.roll();
    });
    element.addEventListener('pointercancel', () => {
      this.drag = null;
      this.roll();
    });
    element.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
      if (step === undefined) return;
      e.preventDefault();
      this.onCourse(this.course + step);
    });
  }

  update(course: number, heading: number): void {
    this.course = course;
    this.heading = heading;
    this.element.setAttribute('aria-valuenow', String(course));
    this.element.setAttribute('aria-valuetext', formatCourse(course));
    this.draw();
    this.roll();
  }

  /** Piksler per grad. */
  private get scale(): number {
    return Math.min(MAX_SCALE, this.element.clientWidth / SPAN);
  }

  /** Ruller korteste vei til valgt kurs når den er satt et annet sted enn i skiva. */
  private roll(): void {
    if (this.drag || this.rolledAt !== null || this.shown === this.course) return;
    this.rolledAt = performance.now();
    const step = (now: number) => {
      const seconds = Math.max(0, now - this.rolledAt!) / 1000;
      this.rolledAt = now;
      const left = turnBetween(this.shown, this.course);
      const isStill = Math.abs(left) < 0.2 || matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (this.drag || isStill) {
        this.rolledAt = null;
        if (!this.drag) this.shown = this.course;
      } else {
        this.shown = normalizeCourse(this.shown + left * (1 - Math.exp(-ROLL * seconds)));
        requestAnimationFrame(step);
      }
      this.draw();
    };
    requestAnimationFrame(step);
  }

  private draw(): void {
    const { canvas, ctx, scale, shown } = this;
    fitCanvas(canvas, ctx);
    const { clientWidth: width, clientHeight: height } = canvas;
    const middle = width / 2;
    const at = (course: number) => middle + turnBetween(shown, course) * scale;
    ctx.clearRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const every = scale < 3 ? 30 : 10;
    const reach = Math.ceil(middle / scale) + 5;
    for (let mark = Math.ceil((shown - reach) / 5) * 5; mark <= shown + reach; mark += 5) {
      const x = middle + (mark - shown) * scale;
      const course = normalizeCourse(mark);
      const isTen = course % 10 === 0;
      const letter = LETTERS[course];
      ctx.fillStyle = letter ? PALETTE.beam : PALETTE.tape;
      ctx.fillRect(x - (letter ? 1.5 : 0.75), 0, letter ? 3 : 1.5, letter ? 14 : isTen ? 11 : 6);
      // Tallene skal ikke stikke fram bak feltet, eller stå for tett på en smal skjerm.
      if (!isTen || Math.abs(x - middle) < BOX + 12) continue;
      if (!letter && course % every !== 0) continue;
      ctx.font = `${letter ? '700 17px' : '12px'} B612, system-ui, sans-serif`;
      ctx.fillText(letter ?? formatCourse(course).slice(0, 3), x, 25);
    }

    // Det som gjenstår av svingen, og baugen. Utenfor skiva blir pila stående i kanten.
    const bow = Math.max(9, Math.min(width - 9, at(this.heading)));
    ctx.fillStyle = PALETTE.courseOnDark;
    ctx.fillRect(Math.min(bow, middle), height - 5, Math.abs(bow - middle), 3);
    ctx.fillStyle = PALETTE.paper;
    ctx.beginPath();
    ctx.moveTo(bow, height - 13);
    ctx.lineTo(bow + 7, height);
    ctx.lineTo(bow - 7, height);
    ctx.fill();

    ctx.fillStyle = PALETTE.courseOnDark;
    ctx.beginPath();
    ctx.roundRect(middle - BOX, 5, BOX * 2, height - 19, 5);
    ctx.fill();
    ctx.fillRect(middle - 1.5, 0, 3, 6);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 17px B612, system-ui, sans-serif';
    ctx.fillText(formatCourse(shown), middle, 5 + (height - 19) / 2 + 1);
  }
}
