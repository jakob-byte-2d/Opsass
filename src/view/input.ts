import type { Point } from '../sim/geometry';
import type { Camera } from './camera';

/** Bevegelse under dette er et trykk. Mer enn det drar i kartet. */
const DRAG_SLOP = 10;
/** Så lenge må fingeren ligge stille for å holde inne. */
const HOLD_MS = 450;

/** Et sikte som er grepet på kartet. */
export interface Grab {
  /** Fingeren ligger på selve håndtaket, og et langt trykk skal ikke bety noe annet. */
  onHandle: boolean;
  turn: (screen: Point) => void;
}

/**
 * Et kort eller langt trykk velger et punkt, én finger flytter kartet, og to fingre zoomer. Et drag
 * som begynner på et sikte, dreier siktet i stedet.
 */
export function attachMapInput(
  canvas: HTMLCanvasElement,
  camera: Camera,
  onChange: () => void,
  onTap: (screen: Point) => void,
  onHold: (screen: Point) => void,
  /** Siktet under fingeren, eller null når det ikke ligger noe der. */
  grabAt: (screen: Point) => Grab | null,
): void {
  const pointers = new Map<number, Point>();
  let start: Point = { x: 0, y: 0 };
  let dragging = false;
  /** Bare én finger som ikke har flyttet seg, teller som et trykk. */
  let isTap = false;
  let holdTimer = 0;
  let grab: Grab | null = null;

  // Uten dette tolker nettleseren draget som et sveip og svelger neste trykk på en knapp.
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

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
    start = local(e);
    dragging = false;
    isTap = pointers.size === 1;
    clearTimeout(holdTimer);
    grab = isTap ? grabAt(start) : null;
    if (!isTap || grab?.onHandle) return;
    holdTimer = window.setTimeout(() => {
      if (!isTap) return;
      isTap = false;
      grab = null;
      onHold(start);
    }, HOLD_MS);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const point = local(e);
    if (pointers.size === 1 && !dragging) {
      if (Math.hypot(point.x - start.x, point.y - start.y) < DRAG_SLOP) return;
      dragging = true;
    }
    isTap = false;
    clearTimeout(holdTimer);
    const before = grip();
    pointers.set(e.pointerId, point);
    if (grab) {
      grab.turn(point);
      return;
    }
    const after = grip();
    if (before.spread > 0 && after.spread > 0) {
      camera.zoomAt(after.center, after.spread / before.spread);
    }
    // Zoom med to fingre skal ikke slippe skipet når kameraet følger det.
    if (pointers.size === 1 || !camera.following) {
      camera.pan(after.center.x - before.center.x, after.center.y - before.center.y);
    }
    onChange();
  });

  // Et langt trykk skal ikke åpne menyen til nettleseren.
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const release = (e: PointerEvent) => {
    clearTimeout(holdTimer);
    pointers.delete(e.pointerId);
    grab = null;
    // Fingeren som blir igjen etter zoom, må flyttes litt før den drar kartet.
    dragging = false;
    const [rest] = pointers.values();
    if (rest) start = rest;
  };
  canvas.addEventListener('pointerup', (e) => {
    const tapped = isTap && pointers.has(e.pointerId);
    isTap = false;
    release(e);
    if (tapped) onTap(start);
  });
  canvas.addEventListener('pointercancel', (e) => {
    isTap = false;
    release(e);
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      camera.zoomAt(local(e), Math.exp(-e.deltaY * 0.0015));
      onChange();
    },
    { passive: false },
  );
}
