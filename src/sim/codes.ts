import { CONFIG } from './config';
import { cellOf, columnName, rowName, type Cell } from './grid';
import { isTunedTo, pickFrequency } from './radio';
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
  /** Meldingene spilleren har fanget opp, eldste først. */
  log: { time: number; position: Cell; target: Cell }[];
}

/** Det spilleren vet om en melding. En del uten nøkkel er null. */
export interface Intercept {
  time: number;
  cipher: string;
  position: Cell | null;
  target: Cell | null;
}

const { cells } = CONFIG.grid;
const config = CONFIG.codes;

export function createCodedStation(source: RandomSource, taken: number[]): CodedStation {
  const frequency = pickFrequency(source, taken);
  const shift = () => Math.floor(randomBetween(source, 1, cells));
  return {
    frequency,
    offset: Math.floor(randomBetween(source, 0, config.patrolSeconds)),
    shifts: {
      position: { column: shift(), row: shift() },
      target: { column: shift(), row: shift() },
    },
    keys: 0,
    log: [],
  };
}

export function addKey(world: World): void {
  world.coded.keys = Math.min(config.keys, world.coded.keys + 1);
}

export function receiveCoded(world: World, events: WorldEvent[]): void {
  const { coded, stranger } = world;
  if (stranger.destroyed || !isTunedTo(world, coded.frequency)) return;
  const every = stranger.hunt ? config.huntSeconds : config.patrolSeconds;
  if ((world.time + coded.offset) % every !== 0) return;
  const isFirst = coded.log.length === 0;
  const report = {
    time: world.time,
    position: cellOf(stranger.vessel.position),
    target: cellOf(stranger.target),
  };
  coded.log = [...coded.log, report].slice(-CONFIG.radio.loggedSightings);
  // Uten nøkkel er det bare den første som er en nyhet.
  if (isFirst || coded.keys > 0) events.push({ type: 'intercepted' });
}

/** Alt spilleren har fanget opp, nyeste først. En ny nøkkel gjelder også de gamle. */
export function interceptLog({ coded }: World): Intercept[] {
  const { shifts, keys, log } = coded;
  return log
    .map(({ time, position, target }) => ({
      time,
      cipher: `${encode(position, shifts.position)} ${encode(target, shifts.target)}`,
      position: keys >= 1 ? position : null,
      target: keys >= 2 ? target : null,
    }))
    .reverse();
}

/** Den siste meldingen. Et ødelagt skip sender ikke mer. */
export function intercept(world: World): Intercept | null {
  return world.stranger.destroyed ? null : (interceptLog(world)[0] ?? null);
}

function encode(cell: Cell, shift: Shift): string {
  return columnName((cell.column + shift.column) % cells) + rowName((cell.row + shift.row) % cells);
}
