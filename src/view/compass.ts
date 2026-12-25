import { formatCourse } from './format';

const SVG = 'http://www.w3.org/2000/svg';

function create(name: string, attributes: Record<string, string | number>): SVGElement {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

/** Kompassrosen er kursvelgeren: spilleren drar pekeren dit skipet skal. Nord er alltid opp. */
export class Compass {
  private readonly pointer = create('g', { class: 'pointer' });
  private readonly hull = create('path', { class: 'hull', d: 'M0-26C11-10 10 6 8 20H-8C-10 6-11-10 0-26z' });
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
    svg.append(this.hull, this.pointer);
    dial.append(svg);

    // Uten dette tolker nettleseren draget som et sveip og svelger neste trykk på en knapp.
    dial.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

    let grabbed: number | null = null;
    const steer = (e: PointerEvent) => {
      const box = dial.getBoundingClientRect();
      const x = e.clientX - box.left - box.width / 2;
      const y = e.clientY - box.top - box.height / 2;
      // Helt i midten er retningen for ustø til å bruke.
      if (Math.hypot(x, y) < box.width * 0.1) return;
      onCourse((Math.atan2(x, -y) * 180) / Math.PI);
    };
    dial.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || grabbed !== null) return;
      grabbed = e.pointerId;
      dial.setPointerCapture(e.pointerId);
      steer(e);
    });
    dial.addEventListener('pointermove', (e) => {
      if (e.pointerId === grabbed) steer(e);
    });
    const release = (e: PointerEvent) => {
      if (e.pointerId === grabbed) grabbed = null;
    };
    dial.addEventListener('pointerup', release);
    dial.addEventListener('pointercancel', release);
    dial.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
      if (step === undefined) return;
      e.preventDefault();
      onCourse(this.course + step);
    });
  }

  update(orderedCourse: number, heading: number): void {
    this.course = orderedCourse;
    this.pointer.setAttribute('transform', `rotate(${orderedCourse})`);
    this.hull.setAttribute('transform', `rotate(${heading})`);
    this.dial.setAttribute('aria-valuenow', String(orderedCourse));
    this.dial.setAttribute('aria-valuetext', formatCourse(orderedCourse));
  }
}
