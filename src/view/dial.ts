import type { Point } from '../sim/geometry';
import { DRAG_START } from './slide';

/**
 * Gjør et rundt instrument til en velger: spilleren drar rundt midten eller bruker piltastene.
 * Vinkelen er i grader med klokka fra toppen. Med `onTap` dreier bare et drag, og et trykk gir
 * stedet på skiva i piksler fra midten.
 */
export function attachDial(
  element: HTMLElement,
  onAngle: (degrees: number) => void,
  onStep: (steps: number) => void,
  onTap?: (offset: Point) => void,
): void {
  // Uten dette tolker nettleseren draget som et sveip og svelger neste trykk på en knapp.
  element.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

  let grabbed: number | null = null;
  let start: Point = { x: 0, y: 0 };
  let turning = false;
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
    start = offset(e);
    turning = !onTap;
    if (turning) turn(e);
  });
  element.addEventListener('pointermove', (e) => {
    if (e.pointerId !== grabbed) return;
    const { x, y } = offset(e);
    if (Math.hypot(x - start.x, y - start.y) >= DRAG_START) turning = true;
    if (turning) turn(e);
  });
  const release = (e: PointerEvent) => {
    if (e.pointerId === grabbed) grabbed = null;
  };
  element.addEventListener('pointerup', (e) => {
    if (e.pointerId === grabbed && !turning) onTap?.(start);
    release(e);
  });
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
