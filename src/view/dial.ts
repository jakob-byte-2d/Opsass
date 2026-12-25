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
  const turn = (e: PointerEvent) => {
    const box = element.getBoundingClientRect();
    const x = e.clientX - box.left - box.width / 2;
    const y = e.clientY - box.top - box.height / 2;
    // Helt i midten er retningen for ustø til å bruke.
    if (Math.hypot(x, y) < box.width * 0.1) return;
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
