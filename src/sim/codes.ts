import { CONFIG } from './config';
import { cellOf, columnName, rowName, type Cell } from './grid';
import { randomBetween, type RandomSource } from './random';
import type { World, WorldEvent } from './world';

/** Forskyvningen av kolonne og rad. Den er lik hele spillet, så koden kan knekkes. */
type Shift = Cell;

/** Radioen til det fremmede skipet. Det melder hvor det er, og hvor det skal. */
export interface CodedStation {
  /** I kHz. */
  frequency: number;
  /** Når i syklusen den sender. */
  offset: number;
  shifts: { position: Shift; target: Shift };
  /** Nøkler spilleren har fått. Den første leser posisjonen, og den andre målet. */
  keys: number;
  /** Den siste meldingen spilleren har fanget opp. */
  last: { time: number; position: Cell; target: Cell } | null;
}

/** Det spilleren vet om den siste meldingen. En del uten nøkkel er null. */
export interface Intercept {
  frequency: number;
  time: number;
  cipher: string;
  position: Cell | null;
  target: Cell | null;
}

const { minFrequency, maxFrequency, step, minGap } = CONFIG.radio;
const { cells } = CONFIG.grid;
const config = CONFIG.codes;

export function createCodedStation(source: RandomSource, taken: number[]): CodedStation {
  let frequency = minFrequency;
  while ([minFrequency, ...taken].some((other) => Math.abs(other - frequency) < minGap)) {
    const steps = Math.round(randomBetween(source, 0, (maxFrequency - minFrequency) / step));
    frequency = minFrequency + steps * step;
  }
  const shift = () => Math.floor(randomBetween(source, 1, cells));
  return {
    frequency,
    offset: Math.floor(randomBetween(source, 0, config.patrolSeconds)),
    shifts: {
      position: { column: shift(), row: shift() },
      target: { column: shift(), row: shift() },
    },
    keys: 0,
    last: null,
  };
}

export function addKey(world: World): void {
  world.coded.keys = Math.min(config.keys, world.coded.keys + 1);
}

export function receiveCoded(world: World, events: WorldEvent[]): void {
  const { coded, stranger } = world;
  if (stranger.destroyed || coded.frequency !== world.radio.frequency) return;
  const every = stranger.hunt ? config.huntSeconds : config.patrolSeconds;
  if ((world.time + coded.offset) % every !== 0) return;
  const isFirst = coded.last === null;
  coded.last = {
    time: world.time,
    position: cellOf(stranger.vessel.position),
    target: cellOf(stranger.target),
  };
  // Uten nøkkel er det bare den første som er en nyhet.
  if (isFirst || coded.keys > 0) events.push({ type: 'intercepted' });
}

export function intercept(world: World): Intercept | null {
  const { frequency, shifts, keys, last } = world.coded;
  if (!last || world.stranger.destroyed) return null;
  return {
    frequency,
    time: last.time,
    cipher: `${encode(last.position, shifts.position)} ${encode(last.target, shifts.target)}`,
    position: keys >= 1 ? last.position : null,
    target: keys >= 2 ? last.target : null,
  };
}

function encode(cell: Cell, shift: Shift): string {
  return columnName((cell.column + shift.column) % cells) + rowName((cell.row + shift.row) % cells);
}
