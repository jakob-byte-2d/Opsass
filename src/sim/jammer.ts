import { CONFIG } from './config';
import { distance, pointAlong, type Point } from './geometry';
import { returnFire } from './threats';
import { hunt, measureBearing, type World, type WorldEvent } from './world';

export interface Jammer {
  on: boolean;
  /** Fra 0 (tom) til 1 (full). */
  charge: number;
}

const config = CONFIG.jammer;

export function canJam(world: World): boolean {
  return world.jammer.charge >= config.minCharge && !world.defeat;
}

export function setJammer(world: World, on: boolean): void {
  world.jammer.on = on && canJam(world);
}

/** Om en radar eller søker på dette stedet blir forstyrret. */
export function isJammed(world: World, position: Point): boolean {
  return world.jammer.on && distance(world.vessel.position, position) <= config.range;
}

export function advanceJammer(world: World, events: WorldEvent[]): void {
  const { jammer } = world;
  if (!jammer.on) {
    jammer.charge = Math.min(1, jammer.charge + 1 / config.chargeSeconds);
    return;
  }
  jammer.charge = Math.max(0, jammer.charge - 1 / config.runSeconds);
  if (world.time % config.heardEvery === 0) reveal(world);
  if (jammer.charge === 0) {
    jammer.on = false;
    events.push({ type: 'jammerEmpty' });
  }
}

/** Støyen gir det fremmede skipet en peiling, akkurat som en radar, men lenger unna. */
function reveal(world: World): void {
  const here = world.vessel.position;
  const there = world.stranger.vessel.position;
  if (world.stranger.destroyed || distance(here, there) > config.exposureRange) return;
  const course = measureBearing(world, there, here);
  hunt(world, 'jammer', pointAlong(there, course, CONFIG.stranger.chaseBearing));
  returnFire(world, 'heard', course);
}
