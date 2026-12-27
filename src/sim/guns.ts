import { say } from './codes';
import { CONFIG } from './config';
import { bearingTo, distance, normalizeCourse, pointAlong, type Point } from './geometry';
import { randomNormal } from './random';
import { damageVessel, destroyStranger, type World, type WorldEvent } from './world';

/** Kanonene er til kort hold. De sikter og skyter selv. Begge skipene har dem. */
export interface Battery {
  /** Salver som er igjen. */
  stock: number;
  /** Når kanonene er ladd igjen. */
  readyAt: number;
}

export interface Guns extends Battery {
  /** Fri ild. Ellers holder de ilden. */
  freeFire: boolean;
}

export interface Salvo {
  /** Om det er spilleren som har skutt. */
  own: boolean;
  origin: Point;
  /** Retningen til hver granat som fortsatt er i luften. */
  courses: number[];
  travelled: number;
  hits: number;
}

const config = CONFIG.guns;

export function createGuns(): Guns {
  return { freeFire: true, stock: 0, readyAt: 0 };
}

export function setFreeFire(world: World, on: boolean): void {
  world.guns.freeFire = on;
}

export function advanceGuns(world: World, events: WorldEvent[]): void {
  const { vessel, stranger, guns } = world;
  const inRange = distance(vessel.position, stranger.vessel.position) <= config.range;
  // Kanonene skyter bare på et skip som er sett, ikke på noe den som skyter ikke vet om.
  if (inRange && !stranger.destroyed) {
    if (guns.freeFire && stranger.track.seen) fire(world, guns, true);
    if (stranger.hunt) fire(world, stranger.guns, false);
  }
  world.salvos = world.salvos.filter((salvo) => fly(world, salvo, events));
}

function fire(world: World, battery: Battery, own: boolean): void {
  if (battery.stock === 0 || world.time < battery.readyAt) return;
  const ends = [world.vessel.position, world.stranger.vessel.position];
  const [origin, target] = own ? ends : ends.reverse();
  const course = bearingTo(origin, target);
  battery.stock -= 1;
  battery.readyAt = world.time + config.reloadSeconds;
  if (!own) say(world, 'salvo', origin);
  world.salvos.push({
    own,
    origin,
    courses: Array.from({ length: config.shells }, () =>
      normalizeCourse(course + randomNormal(world) * config.spread),
    ),
    travelled: 0,
    hits: 0,
  });
}

/** Flytter en salve ett sekund, og sier om den fortsatt er i luften. */
function fly(world: World, salvo: Salvo, events: WorldEvent[]): boolean {
  const { stranger, vessel } = world;
  const step = config.speed / 3600;
  if (!salvo.own || !stranger.destroyed) {
    const target = salvo.own ? stranger.vessel.position : vessel.position;
    const flying = salvo.courses.filter((course) => {
      const from = pointAlong(salvo.origin, course, salvo.travelled);
      return missBy(from, course, step, target) > config.hitRange;
    });
    const hits = salvo.courses.length - flying.length;
    salvo.courses = flying;
    salvo.hits += hits;
    if (!salvo.own) damageVessel(world, hits, events);
    else {
      stranger.hull -= hits;
      if (stranger.hull <= 0) {
        destroyStranger(world);
        events.push({ type: 'hit' });
        return false;
      }
    }
  }
  if (world.defeat) return false;
  salvo.travelled += step;
  if (salvo.travelled < config.range && salvo.courses.length > 0) return true;
  if (salvo.own) events.push({ type: 'salvo', hits: salvo.hits });
  else if (salvo.hits > 0) events.push({ type: 'struck', hits: salvo.hits });
  return false;
}

/** Den korteste avstanden til målet mens granaten flyr rett fram i ett steg. */
function missBy(from: Point, course: number, step: number, target: Point): number {
  const to = pointAlong(from, course, step);
  const along = ((target.x - from.x) * (to.x - from.x) + (target.y - from.y) * (to.y - from.y)) / step ** 2;
  return distance(pointAlong(from, course, step * Math.min(1, Math.max(0, along))), target);
}
