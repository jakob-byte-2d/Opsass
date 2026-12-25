import type { Point } from '../sim/geometry';
import type { Camera } from './camera';

/** Bevegelse under dette regnes som et trykk, ikke et drag. */
const TAP_SLOP = 10;

/** Trykk setter kurs, ett-finger-drag flytter kartet, to fingre zoomer. */
export function attachInput(
  canvas: HTMLCanvasElement,
  camera: Camera,
  onTap: (screen: Point) => void,
  onCameraChange: () => void,
): void {
  const pointers = new Map<number, Point>();
  let start: Point = { x: 0, y: 0 };
  let isTap = false;

  const local = (e: PointerEvent | WheelEvent): Point => {
    const box = canvas.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  /** Midtpunkt og avstand for fingrene som er nede. */
  const grip = () => {
    const [a, b = a] = [...pointers.values()];
    return {
      center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      spread: Math.hypot(a.x - b.x, a.y - b.y),
    };
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, local(e));
    isTap = pointers.size === 1;
    start = local(e);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const point = local(e);
    if (isTap && Math.hypot(point.x - start.x, point.y - start.y) < TAP_SLOP) return;
    isTap = false;
    const before = grip();
    pointers.set(e.pointerId, point);
    const after = grip();
    if (before.spread > 0 && after.spread > 0) {
      camera.zoomAt(before.center, after.spread / before.spread);
    }
    camera.pan(after.center.x - before.center.x, after.center.y - before.center.y);
    onCameraChange();
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!pointers.delete(e.pointerId)) return;
    if (isTap) onTap(start);
    isTap = false;
  });

  canvas.addEventListener('pointercancel', (e) => {
    pointers.delete(e.pointerId);
    isTap = false;
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      camera.zoomAt(local(e), Math.exp(-e.deltaY * 0.0015));
      onCameraChange();
    },
    { passive: false },
  );
}
