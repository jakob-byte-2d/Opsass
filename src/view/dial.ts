import type { Point } from '../sim/geometry';

/**
 * Gjør et rundt instrument til en velger: spilleren drar rundt midten eller bruker piltastene.
 * Vinkelen er i grader med klokka fra toppen.
 */
export function attachDial(
  element: HTMLElement,
  onAngle: (degrees: number) => void,
  onStep: (steps: number) => void,
): void {
  // Uten dette tolker nettleseren draget som et sveip og svelger neste trykk på en knapp.
  element.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

  let grabbed: number | null = null;
  const offset = (e: PointerEvent): Point => {
    const box = element.getBoundingClientRect();
    return {
      x: e.clientX - box.left - box.width / 2,
      y: e.clientY - box.top - box.height / 2,
    };
  };
  const turn = (e: PointerEvent) => {
    const { x, y } = offset(e);
    // Helt i midten er retningen for ustø til å bruke.
    if (Math.hypot(x, y) < element.clientWidth * 0.1) return;
    onAngle((Math.atan2(x, -y) * 180) / Math.PI);
  };
  element.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || grabbed !== null) return;
    grabbed = e.pointerId;
    element.setPointerCapture(e.pointerId);
    turn(e);
  });
  element.addEventListener('pointermove', (e) => {
    if (e.pointerId === grabbed) turn(e);
  });
  const release = (e: PointerEvent) => {
    if (e.pointerId === grabbed) grabbed = null;
  };
  element.addEventListener('pointerup', release);
  element.addEventListener('pointercancel', release);
  element.addEventListener('keydown', (e) => {
    const step = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
      PageUp: 10,
      PageDown: -10,
    }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    onStep(step);
  });
}
