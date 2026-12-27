import { CONFIG } from './config';
import { cellOf, type Cell } from './grid';
import { beaconStrength } from './mission';
import { randomBetween, type RandomSource } from './random';
import { afloat, type World, type WorldEvent } from './world';

/** Radioen om bord. Operasjonen og fienden høres hele tiden, og hjulet leter etter nødsenderen. */
export interface Radio {
  /** Frekvensen hjulet står på, i kHz. */
  frequency: number;
  /** Operasjonsfrekvensen. Den er oppgitt fra start, og er lik hele spillet. */
  operation: number;
  /** Når i syklusen operasjonen sender. */
  offset: number;
  /** Det spilleren har hørt fra operasjonen, eldste først. */
  log: Report[];
}

/** En melding fra operasjonen om hvor fienden er sett. */
export interface Report {
  time: number;
  cell: Cell;
}

const config = CONFIG.radio;
const { minFrequency, maxFrequency, step, tuneStep, clearWithin, minGap, bandwidth, messageSeconds, loggedSightings } = config;

export function createRadio(source: RandomSource): Radio {
  const operation = pickFrequency(source, []);
  return {
    frequency: operation,
    operation,
    offset: Math.floor(randomBetween(source, 0, messageSeconds)),
    log: [],
  };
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

/** Operasjonen melder hvor fienden er sett, ett skip om gangen. */
export function receiveRadio(world: World, events: WorldEvent[]): void {
  const { radio, time } = world;
  const turn = (time + radio.offset) / messageSeconds;
  const strangers = afloat(world);
  if (strangers.length === 0 || !Number.isInteger(turn)) return;
  const stranger = strangers[turn % strangers.length];
  radio.log = [...radio.log, { time, cell: cellOf(stranger.vessel.position) }].slice(-loggedSightings);
  events.push({ type: 'message' });
}
