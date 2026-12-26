import { CONFIG } from './config';
import { cellOf, type Cell } from './grid';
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
  /** Den siste meldingen spilleren har hørt fra operasjonen. */
  last: Report | null;
}

/** Hva operasjonen har fortalt om et depot. Kolonne og rad kommer hver for seg. */
export interface Briefing {
  column: boolean;
  row: boolean;
}

type Report =
  | { kind: 'depot'; time: number; index: number }
  | { kind: 'sighting'; time: number; cell: Cell };

/** En melding slik spilleren kan lese den. En ukjent del av et depot er null. */
export interface RadioMessage {
  kind: Report['kind'];
  time: number;
  column: number | null;
  row: number | null;
}

const config = CONFIG.radio;
const { minFrequency, maxFrequency, step, minGap, bandwidth, messageSeconds } = config;

export function createRadio(source: RandomSource): Radio {
  const operation = pickFrequency(source, []);
  return {
    frequency: operation,
    operation,
    offset: Math.floor(randomBetween(source, 0, messageSeconds)),
    last: null,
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
  const rounded = Math.round(frequency / step) * step;
  world.radio.frequency = Math.min(maxFrequency, Math.max(minFrequency, rounded));
}

/** Fra 0 (bare støy) til 1 (midt på en sender). */
export function radioStrength(world: World): number {
  const senders = [world.radio.operation];
  if (!world.stranger.destroyed) senders.push(world.coded.frequency);
  const gaps = senders.map((frequency) => Math.abs(frequency - world.radio.frequency));
  return Math.max(0, 1 - Math.min(...gaps, bandwidth) / bandwidth);
}

/**
 * Operasjonen sender bare det spilleren ikke har fått. Lytter spilleren et annet sted, kommer
 * meldingen altså senere, men den går ikke tapt.
 */
export function receiveRadio(world: World, events: WorldEvent[]): void {
  const { radio, stranger, time } = world;
  const clock = time + radio.offset;
  if (radio.frequency !== radio.operation || clock % messageSeconds !== 0) return;
  const turn = clock / messageSeconds;
  const isSighting = turn % config.sightingEvery === 0 && !stranger.destroyed;
  if (isSighting) {
    radio.last = { kind: 'sighting', time, cell: cellOf(stranger.vessel.position) };
  } else {
    const index = nextDepot(world, turn);
    if (index === null) return;
    const { briefing } = world.depots[index];
    if (briefing.column) briefing.row = true;
    else briefing.column = true;
    radio.last = { kind: 'depot', time, index };
  }
  events.push({ type: 'message' });
}

/** Det første depotet det mangler noe om. Er alle kjent, gjentas de etter tur. */
function nextDepot({ depots }: World, turn: number): number | null {
  const active = depots.flatMap((d, i) => (d.track.number === null ? [i] : []));
  if (active.length === 0) return null;
  const unknown = active.find((i) => !depots[i].briefing.column || !depots[i].briefing.row);
  return unknown ?? active[turn % active.length];
}

/** Den siste meldingen fra operasjonen. Et depot som er sett, er ikke lenger en nyhet. */
export function operationMessage({ radio, depots }: World): RadioMessage | null {
  const { last } = radio;
  if (!last) return null;
  if (last.kind === 'sighting') return { kind: last.kind, time: last.time, ...last.cell };
  const { position, briefing, track } = depots[last.index];
  if (track.number !== null) return null;
  const cell = cellOf(position);
  return {
    kind: last.kind,
    time: last.time,
    column: briefing.column ? cell.column : null,
    row: briefing.row ? cell.row : null,
  };
}
