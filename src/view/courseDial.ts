import { turnBetween } from '../sim/geometry';
import { attachDial } from './dial';
import { formatCourse } from './format';

const SVG = 'http://www.w3.org/2000/svg';

function create(name: string, attributes: Record<string, string | number>): SVGElement {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

/**
 * Kompassrosa velger en retning: kursen til skipet, eller hvor et verktøy peker. Nord er alltid opp,
 * og fargen på pekeren settes med `--pointer`.
 */
export class CourseDial {
  private readonly pointer = create('g', { class: 'pointer' });
  private readonly hull = create('path', { class: 'hull', d: 'M0-26C11-10 10 6 8 20H-8C-10 6-11-10 0-26z' });
  /** Buen fra baugen til valgt retning. For skipet er det svingen som gjenstår. */
  private readonly turn = create('path', { class: 'turn' });
  private course = 0;

  constructor(
    private readonly dial: HTMLElement,
    onCourse: (degrees: number) => void,
  ) {
    const svg = create('svg', { viewBox: '-100 -100 200 200', 'aria-hidden': 'true' });
    svg.append(create('circle', { class: 'face', r: 98 }));
    for (let degrees = 0; degrees < 360; degrees += 10) {
      const major = degrees % 30 === 0;
      svg.append(
        create('path', {
          class: major ? 'tick major' : 'tick',
          d: `M0-94V${major ? -82 : -87}`,
          transform: `rotate(${degrees})`,
        }),
      );
    }
    ['N', 'Ø', 'S', 'V'].forEach((letter, i) => {
      const angle = (i * Math.PI) / 2;
      const text = create('text', { x: Math.sin(angle) * 66, y: -Math.cos(angle) * 66 });
      text.textContent = letter;
      svg.append(text);
    });
    this.pointer.append(create('path', { d: 'M0-34V-80' }), create('circle', { cy: -80, r: 13 }));
    svg.append(this.turn, this.hull, this.pointer);
    dial.append(svg);

    attachDial(dial, onCourse, (steps) => onCourse(this.course + steps));
  }

  update(course: number, heading: number): void {
    this.course = course;
    this.pointer.setAttribute('transform', `rotate(${course})`);
    this.hull.setAttribute('transform', `rotate(${heading})`);
    this.turn.setAttribute('d', arc(heading, turnBetween(heading, course)));
    this.dial.setAttribute('aria-valuenow', String(Math.round(course) % 360));
    this.dial.setAttribute('aria-valuetext', formatCourse(course));
  }
}

function arc(from: number, degrees: number): string {
  const radius = 48;
  const at = (course: number) => {
    const angle = (course * Math.PI) / 180;
    return `${Math.sin(angle) * radius} ${-Math.cos(angle) * radius}`;
  };
  return `M${at(from)}A${radius} ${radius} 0 0 ${degrees > 0 ? 1 : 0} ${at(from + degrees)}`;
}
