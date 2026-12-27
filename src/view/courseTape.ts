import { normalizeCourse, turnBetween } from '../sim/geometry';
import { formatCourse } from './format';
import { PALETTE } from './palette';
import { RollingScale } from './rollingScale';

/** Halve bredden på feltet med navnet og retningen. */
const BOX = 43;
const LETTERS: Record<number, string> = { 0: 'N', 90: 'Ø', 180: 'S', 270: 'V' };

/** Det gradeskiva er koblet til. */
export interface Coupling {
  /** Navnet står på skiva med store bokstaver. */
  name: string;
  color: string;
  course: number;
}

/**
 * Den lange gradeskiva over fanene. Den stiller retningen til skipet eller til ett verktøy, og
 * navn og farge viser hvilket. Den lille pila viser hvor baugen peker.
 */
export class CourseTape extends RollingScale {
  private name = '';
  private color = '';
  private heading = 0;

  constructor(element: HTMLElement, onCourse: (degrees: number) => void) {
    super(element, { span: 120, maxScale: 4, steps: [1, 10], onValue: onCourse });
  }

  update({ name, color, course }: Coupling, heading: number): void {
    Object.assign(this, { name, color, heading });
    this.element.style.setProperty('--coupled', color);
    this.element.setAttribute('aria-label', `Retning for ${name.toLowerCase()}`);
    this.element.setAttribute('aria-valuenow', String(Math.round(course) % 360));
    this.element.setAttribute('aria-valuetext', formatCourse(course));
    this.show(course);
  }

  protected bound(course: number): number {
    return normalizeCourse(course);
  }

  /** Korteste vei rundt. */
  protected between(from: number, to: number): number {
    return turnBetween(from, to);
  }

  protected draw(width: number, height: number): void {
    const { ctx, scale, shown, color } = this;
    const middle = width / 2;

    const every = scale < 2.5 ? 30 : 10;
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
      ctx.fillText(letter ?? formatCourse(course).slice(0, 3), x, 27);
    }

    // Vinkelen mellom baugen og den valgte retningen. Utenfor skiva blir pila stående i kanten.
    const at = middle + turnBetween(shown, this.heading) * scale;
    const bow = Math.max(9, Math.min(width - 9, at));
    ctx.fillStyle = color;
    ctx.fillRect(Math.min(bow, middle), height - 5, Math.abs(bow - middle), 3);
    ctx.fillStyle = PALETTE.paper;
    ctx.beginPath();
    ctx.moveTo(bow, height - 13);
    ctx.lineTo(bow + 7, height);
    ctx.lineTo(bow - 7, height);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(middle - BOX, 4, BOX * 2, height - 18, 5);
    ctx.fill();
    ctx.fillRect(middle - 1.5, 0, 3, 6);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 11px B612, system-ui, sans-serif';
    ctx.fillText(this.name.toUpperCase(), middle, 15);
    ctx.font = '700 18px B612, system-ui, sans-serif';
    ctx.fillText(formatCourse(shown), middle, height - 24);
  }
}
