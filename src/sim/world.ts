import { CONFIG } from './config';
import { bearingTo, distance, normalizeCourse, pointAlong, turnBetween, type Point } from './geometry';
import { randomBetween, type RandomSource } from './random';
import { advanceSecond, createVessel, type Vessel } from './vessel';

export interface Depot {
  position: Point;
  /** Nummeret spilleren kjenner det under. Null til radaren eller øyet har fanget det opp. */
  number: number | null;
  discovered: boolean;
  /** Når radaren sist fikk ekko. */
  lastEcho: number | null;
}

export interface Radar {
  on: boolean;
  /** Retningen strålen peker, i grader fra nord. */
  beam: number;
}

/** Bare data, så hele spillet kan lagres som JSON. */
export interface World {
  seed: number;
  /** Sekunder siden start. */
  time: number;
  vessel: Vessel;
  radar: Radar;
  depots: Depot[];
}

/** Det spilleren vet om noe på kartet. Visningen skal bruke dette, aldri `depots`. */
export interface Contact {
  number: number;
  position: Point;
  discovered: boolean;
  lastEcho: number | null;
}

export type WorldEvent =
  | { type: 'contact'; number: number }
  | { type: 'discovered'; number: number; remaining: number };

export function createWorld(seed: number): World {
  const vessel = createVessel();
  const depots = placeDepots({ rngState: seed | 0 }, vessel.position).map((position) => ({
    position,
    number: null,
    discovered: false,
    lastEcho: null,
  }));
  return { seed, time: 0, vessel, radar: { on: false, beam: 0 }, depots };
}

/** Hvert depot ligger så nær det forrige at en kort tur er nok til å få det på radaren. */
function placeDepots(source: RandomSource, start: Point): Point[] {
  const { count, minStep, maxStep, minSeparation } = CONFIG.depots;
  const chain = [start];
  while (chain.length <= count) {
    const candidate = pointAlong(
      chain[chain.length - 1],
      randomBetween(source, 0, 360),
      randomBetween(source, minStep, maxStep),
    );
    // Fra start skal alt være utenfor radaren. Et punkt rett bort fra kjeden passer alltid.
    const clearOfStart = distance(start, candidate) >= minStep;
    if (clearOfStart && chain.every((p) => distance(p, candidate) >= minSeparation)) {
      chain.push(candidate);
    }
  }
  return chain.slice(1);
}

export function setRadar(world: World, on: boolean): void {
  world.radar.on = on;
}

export function contacts(world: World): Contact[] {
  return world.depots
    .flatMap(({ number, position, discovered, lastEcho }) =>
      number === null ? [] : [{ number, position, discovered, lastEcho }],
    )
    .sort((a, b) => a.number - b.number);
}

/** Flytter spillet ett sekund fram. Endrer `world` og returnerer det som skjedde. */
export function advanceWorld(world: World): WorldEvent[] {
  const events: WorldEvent[] = [];
  world.time += 1;
  advanceSecond(world.vessel);
  if (world.radar.on) sweep(world, events);
  lookOut(world, events);
  return events;
}

function sweep(world: World, events: WorldEvent[]): void {
  const { radar, vessel } = world;
  const { range, degreesPerSecond } = CONFIG.radar;
  for (const depot of world.depots) {
    const ahead = turnBetween(radar.beam, bearingTo(vessel.position, depot.position));
    const swept = ahead >= 0 && ahead < degreesPerSecond;
    if (!swept || distance(vessel.position, depot.position) > range) continue;
    depot.lastEcho = world.time;
    if (depot.number === null) {
      depot.number = nextNumber(world);
      events.push({ type: 'contact', number: depot.number });
    }
  }
  radar.beam = normalizeCourse(radar.beam + degreesPerSecond);
}

function lookOut(world: World, events: WorldEvent[]): void {
  for (const depot of world.depots) {
    if (depot.discovered) continue;
    if (distance(world.vessel.position, depot.position) > CONFIG.depots.sightRange) continue;
    depot.discovered = true;
    depot.number ??= nextNumber(world);
    const remaining = world.depots.filter((d) => !d.discovered).length;
    events.push({ type: 'discovered', number: depot.number, remaining });
  }
}

/** Kontakter får nummer i den rekkefølgen spilleren møter dem. */
function nextNumber(world: World): number {
  return world.depots.filter((d) => d.number !== null).length + 1;
}
