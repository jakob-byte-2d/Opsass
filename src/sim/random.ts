/** Tilfeldighet med tilstanden utenfor funksjonen, så samme frø alltid gir samme spill. */
export interface RandomSource {
  rngState: number;
}

/** Mulberry32: et tall i [0, 1). */
export function random(source: RandomSource): number {
  source.rngState = (source.rngState + 0x6d2b79f5) | 0;
  let t = source.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randomBetween(source: RandomSource, min: number, max: number): number {
  return min + random(source) * (max - min);
}

/** Normalfordelt med snitt 0 og standardavvik 1. */
export function randomNormal(source: RandomSource): number {
  const u = 1 - random(source);
  const v = random(source);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
