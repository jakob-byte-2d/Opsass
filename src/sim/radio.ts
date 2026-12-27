import { CONFIG } from './config';
import { cellOf, type Cell } from './grid';
import { beaconStrength } from './mission';
import { randomBetween, type RandomSource } from './random';
import type { World, WorldEvent } from './world';

/** Radioen om bord, og meldingene fra egen side. */
export interface Radio {
  /** Frekvensen spilleren lytter på, i kHz. */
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

/** Fra 0 (bare støy) til 1 (midt på en sender). Nødsenderen er svakere jo lenger unna den er. */
export function radioStrength(world: World): number {
  const { radio, coded, mission, stranger, stations } = world;
  const isEnemyLeft = !stranger.destroyed || stations.some((s) => s.side === 'enemy');
  const senders = [
    { frequency: radio.operation, power: 1 },
    { frequency: coded.frequency, power: isEnemyLeft ? 1 : 0 },
    { frequency: mission.beacon, power: beaconStrength(world) },
  ];
  return Math.max(
    ...senders.map(({ frequency, power }) => {
      const gap = Math.abs(frequency - radio.frequency);
      return power * Math.max(0, 1 - gap / bandwidth);
    }),
  );
}

/** Operasjonen melder hvor fienden er sett. Lytter spilleren et annet sted, går meldingen tapt. */
export function receiveRadio(world: World, events: WorldEvent[]): void {
  const { radio, stranger, time } = world;
  if (stranger.destroyed || !isTunedTo(world, radio.operation)) return;
  if ((time + radio.offset) % messageSeconds !== 0) return;
  radio.log = [...radio.log, { time, cell: cellOf(stranger.vessel.position) }].slice(-loggedSightings);
  events.push({ type: 'message' });
}
