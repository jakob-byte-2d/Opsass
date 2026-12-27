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
  /** Det spilleren har hørt fra operasjonen, eldste først. */
  log: Report[];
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
  /** Depotet er sett, så meldingen er ikke lenger til nytte. */
  done: boolean;
}

const config = CONFIG.radio;
const { minFrequency, maxFrequency, step, tuneStep, clearWithin, minGap, bandwidth, messageSeconds } = config;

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

/** Fra 0 (bare støy) til 1 (midt på en sender). */
export function radioStrength(world: World): number {
  const senders = [world.radio.operation];
  if (!world.stranger.destroyed) senders.push(world.coded.frequency);
  const gaps = senders.map((frequency) => Math.abs(frequency - world.radio.frequency));
  return Math.max(0, 1 - Math.min(...gaps, bandwidth) / bandwidth);
}

/**
 * Operasjonen sender det spilleren ikke har fått. Lytter spilleren et annet sted, kommer meldingen
 * altså senere, men den går ikke tapt.
 */
export function receiveRadio(world: World, events: WorldEvent[]): void {
  const { radio, stranger, time } = world;
  const clock = time + radio.offset;
  if (!isTunedTo(world, radio.operation) || clock % messageSeconds !== 0) return;
  const turn = clock / messageSeconds;
  if (turn % config.sightingEvery === 0 && !stranger.destroyed) {
    record(radio, { kind: 'sighting', time, cell: cellOf(stranger.vessel.position) });
  } else {
    // Bare meldingene om depoter telles, ellers ville noen depoter aldri blitt gjentatt.
    const sightings = stranger.destroyed ? 0 : Math.floor(turn / config.sightingEvery);
    const index = nextDepot(world, turn - sightings);
    if (index === null) return;
    brief(world, index);
    record(radio, { kind: 'depot', time, index });
  }
  events.push({ type: 'message' });
}

/** Forteller spilleren neste del av ruta. Å merke den på kartet er opp til spilleren. */
function brief(world: World, index: number): void {
  const { briefing } = world.depots[index];
  if (!briefing.column) briefing.column = true;
  else briefing.row = true;
}

/** Det første depotet det mangler noe om. Er alle kjent, gjentas de etter tur. */
function nextDepot({ depots }: World, turn: number): number | null {
  const active = depots.flatMap((d, i) => (d.track.number === null ? [i] : []));
  if (active.length === 0) return null;
  const unknown = active.find((i) => !depots[i].briefing.column || !depots[i].briefing.row);
  return unknown ?? active[turn % active.length];
}

/** Et depot står bare én gang i loggen, og de eldste observasjonene faller ut. */
function record(radio: Radio, report: Report): void {
  const rest = radio.log.filter(
    (old) => old.kind !== 'depot' || report.kind !== 'depot' || old.index !== report.index,
  );
  const log = [...rest, report];
  const sightings = log.filter((r) => r.kind === 'sighting').length;
  let tooMany = sightings - config.loggedSightings;
  radio.log = log.filter((r) => r.kind !== 'sighting' || tooMany-- <= 0);
}

/** Alt spilleren har hørt fra operasjonen, nyeste først. */
export function operationLog({ radio, depots }: World): RadioMessage[] {
  return radio.log
    .map((report): RadioMessage => {
      const { kind, time } = report;
      if (kind === 'sighting') return { kind, time, ...report.cell, done: false };
      const { position, briefing, track } = depots[report.index];
      const cell = cellOf(position);
      return {
        kind,
        time,
        column: briefing.column ? cell.column : null,
        row: briefing.row ? cell.row : null,
        done: track.number !== null,
      };
    })
    .reverse();
}

/** Den siste meldingen fra operasjonen. Et depot som er sett, er ikke lenger en nyhet. */
export function operationMessage(world: World): RadioMessage | null {
  const [last] = operationLog(world);
  return last && !last.done ? last : null;
}
