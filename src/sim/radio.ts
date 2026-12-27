import { CONFIG } from './config';
import { beaconStrength } from './mission';
import { randomBetween, type RandomSource } from './random';
import type { World } from './world';

/** Radioen om bord. Operasjonen og fienden høres hele tiden, og hjulet leter etter nødsenderen. */
export interface Radio {
  /** Frekvensen hjulet står på, i kHz. */
  frequency: number;
  /** Operasjonsfrekvensen. Den er oppgitt fra start, og er lik hele spillet. */
  operation: number;
}

const config = CONFIG.radio;
const { minFrequency, maxFrequency, step, tuneStep, clearWithin, minGap, bandwidth } = config;

export function createRadio(source: RandomSource): Radio {
  const operation = pickFrequency(source, []);
  return { frequency: operation, operation };
}

/** En tilfeldig frekvens et stykke unna de som er tatt. */
export function pickFrequency(source: RandomSource, taken: number[]): number {
  for (;;) {
    const steps = Math.round(randomBetween(source, 0, (maxFrequency - minFrequency) / step));
    const frequency = minFrequency + steps * step;
    if (taken.every((other) => Math.abs(other - frequency) >= minGap)) return frequency;
  }
}

export function tuneRadio(world: World, frequency: number): void {
  const rounded = Math.round(frequency / tuneStep) * tuneStep;
  world.radio.frequency = Math.min(maxFrequency, Math.max(minFrequency, rounded));
}

/** Om radioen står nær nok en sender til at meldingene er tydelige. */
export function isTunedTo({ radio }: World, sender: number): boolean {
  return Math.abs(radio.frequency - sender) <= clearWithin;
}

/** Signalet fra nødsenderen: 0 er bare støy, og 1 er midt på frekvensen og helt inntil. */
export function radioStrength(world: World): number {
  const gap = Math.abs(world.mission.beacon - world.radio.frequency);
  return beaconStrength(world) * Math.max(0, 1 - gap / bandwidth);
}
