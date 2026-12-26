const DELAY_MS = 400;
const INTERVAL_MS = 70;

/** Kjører handlingen ved trykk, og om og om igjen mens knappen holdes inne. */
export function attachRepeat(button: HTMLElement, action: () => void): void {
  let timer = 0;
  let repeated = false;
  const stop = () => clearTimeout(timer);
  button.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    stop();
    repeated = false;
    const repeat = () => {
      repeated = true;
      action();
      timer = window.setTimeout(repeat, INTERVAL_MS);
    };
    timer = window.setTimeout(repeat, DELAY_MS);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) {
    button.addEventListener(type, stop);
  }
  // Et langt trykk skal ikke åpne menyen til nettleseren.
  button.addEventListener('contextmenu', (e) => e.preventDefault());
  button.addEventListener('click', () => {
    if (!repeated) action();
    repeated = false;
  });
}
