import { say } from './codes';
import { CONFIG } from './config';
import { bearingTo, distance, normalizeCourse, pointAlong, type Point } from './geometry';
import { randomNormal } from './random';
import { afloat, damageVessel, destroyStranger, type World, type WorldEvent } from './world';

/** Kanonene er til kort hold. De sikter og skyter selv. Alle skipene har dem. */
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
  return { freeFire: true, stock: CONFIG.guns.startStock, readyAt: 0 };
}

export function setFreeFire(world: World, on: boolean): void {
  world.guns.freeFire = on;
}

export function advanceGuns(world: World, events: WorldEvent[]): void {
  const { guns } = world;
  const here = world.vessel.position;
  const near = afloat(world)
    .map((stranger) => ({ stranger, miles: distance(here, stranger.vessel.position) }))
    .filter(({ miles }) => miles <= config.range)
    .sort((a, b) => a.miles - b.miles)
    .map(({ stranger }) => stranger);
  // Kanonene skyter bare på et skip som er sett, ikke på noe den som skyter ikke vet om.
  const target = near.find((s) => s.track.seen);
  if (guns.freeFire && target) fire(world, guns, here, target.vessel.position, true);
  for (const stranger of near) {
    if (stranger.hunt && fire(world, stranger.guns, stranger.vessel.position, here, false)) {
      say(world, 'salvo', stranger);
    }
  }
  world.salvos = world.salvos.filter((salvo) => fly(world, salvo, events));
}

/** Skyter en salve hvis kanonene er klare, og sier om de var det. */
function fire(world: World, battery: Battery, origin: Point, target: Point, own: boolean): boolean {
  if (battery.stock === 0 || world.time < battery.readyAt) return false;
  const course = bearingTo(origin, target);
  battery.stock -= 1;
  battery.readyAt = world.time + config.reloadSeconds;
  world.salvos.push({
    own,
    origin,
    courses: Array.from({ length: config.shells }, () =>
      normalizeCourse(course + randomNormal(world) * config.spread),
    ),
    travelled: 0,
    hits: 0,
  });
  return true;
}

/** Flytter en salve ett sekund, og sier om den fortsatt er i luften. */
function fly(world: World, salvo: Salvo, events: WorldEvent[]): boolean {
  const step = config.speed / 3600;
  /** Fjerner granatene som treffer, og sier hvor mange det var. */
  const strike = (target: Point): number => {
    const flying = salvo.courses.filter((course) => {
      const from = pointAlong(salvo.origin, course, salvo.travelled);
      return missBy(from, course, step, target) > config.hitRange;
    });
    const hits = salvo.courses.length - flying.length;
    salvo.courses = flying;
    salvo.hits += hits;
    return hits;
  };
  if (!salvo.own) damageVessel(world, strike(world.vessel.position), events);
  else {
    for (const stranger of afloat(world)) {
      stranger.hull -= strike(stranger.vessel.position);
      if (stranger.hull > 0) continue;
      destroyStranger(stranger);
      events.push({ type: 'hit' });
      return false;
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
