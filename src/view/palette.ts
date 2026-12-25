/** Fargene kartet tegnes med. Fargene i panelene ligger i style.css. */
export const PALETTE = {
  chart: '#f7faf6',
  outside: '#c3d6d4',
  grid: '#cfe0df',
  gridText: '#5e7f82',
  ink: '#0b3a44',
  warning: '#c62f1d',
  /** Ett signal, én farge. Bokstaven på linja gjør at fargen ikke må skilles. */
  signals: ['#b3186d', '#1a5fc4', '#9a5800'],
};

export function signalColor(label: string): string {
  const index = label.charCodeAt(0) - 'A'.charCodeAt(0);
  return PALETTE.signals[index % PALETTE.signals.length];
}
