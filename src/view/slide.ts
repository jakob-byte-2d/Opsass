/** Så langt må fingeren flytte seg før et trykk blir til et drag. */
export const DRAG_START = 6;

export interface SlideActions {
  /** Andelen er 0 nederst på sporet og 1 øverst. */
  onDrag: (share: number) => void;
  onTap: (share: number) => void;
  /** Piltastene gir ett trinn opp eller ned. */
  onStep: (step: number) => void;
}

/** Gjør `element` til en loddrett skyver. `track` er strekningen håndtaket går langs. */
export function attachSlide(element: HTMLElement, track: HTMLElement, actions: SlideActions): void {
  // Uten dette tolker nettleseren draget som et sveip og svelger neste trykk på en knapp.
  element.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  const shareAt = (clientY: number) => {
    const box = track.getBoundingClientRect();
    return Math.min(1, Math.max(0, (box.bottom - clientY) / box.height));
  };
  let grabbed: { id: number; y: number; dragging: boolean } | null = null;
  element.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || grabbed) return;
    grabbed = { id: e.pointerId, y: e.clientY, dragging: false };
    element.setPointerCapture(e.pointerId);
  });
  element.addEventListener('pointermove', (e) => {
    if (e.pointerId !== grabbed?.id) return;
    if (Math.abs(e.clientY - grabbed.y) >= DRAG_START) grabbed.dragging = true;
    if (grabbed.dragging) actions.onDrag(shareAt(e.clientY));
  });
  element.addEventListener('pointerup', (e) => {
    if (e.pointerId !== grabbed?.id) return;
    if (!grabbed.dragging) actions.onTap(shareAt(e.clientY));
    grabbed = null;
  });
  element.addEventListener('pointercancel', (e) => {
    if (e.pointerId === grabbed?.id) grabbed = null;
  });
  element.addEventListener('keydown', (e) => {
    const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    actions.onStep(step);
  });
}

export function part(name: string): HTMLElement {
  const element = document.createElement('div');
  element.className = name;
  return element;
}
