import { CONFIG } from './config';
import { bearingTo, distance, normalizeCourse, pointAlong, type Point } from './geometry';
import { randomNormal } from './random';
import { destroyStranger, type World, type WorldEvent } from './world';

/** Kanonene er til kort hold. De sikter og skyter selv når de har lov. */
export interface Guns {
  /** Fri ild. Ellers holder de ilden. */
  freeFire: boolean;
  /** Salver som er igjen. */
  stock: number;
  /** Når kanonene er ladd igjen. */
  readyAt: number;
  salvos: Salvo[];
}

export interface Salvo {
  origin: Point;
  /** Retningen til hver granat som fortsatt er i luften. */
  courses: number[];
  travelled: number;
  hits: number;
}

const config = CONFIG.guns;

export function createGuns(): Guns {
  return { freeFire: true, stock: config.startStock, readyAt: 0, salvos: [] };
}

export function setFreeFire(world: World, on: boolean): void {
  world.guns.freeFire = on;
}

export function advanceGuns(world: World, events: WorldEvent[]): void {
  const { guns } = world;
  if (guns.freeFire && guns.stock > 0 && world.time >= guns.readyAt && hasTarget(world)) fire(world);
  guns.salvos = guns.salvos.filter((salvo) => fly(world, salvo, events));
}

/** Kanonene skyter bare på et skip som er sett, ikke på noe spilleren ikke vet om. */
function hasTarget({ vessel, stranger }: World): boolean {
  return (
    !stranger.destroyed &&
    stranger.track.number !== null &&
    distance(vessel.position, stranger.vessel.position) <= config.range
  );
}

function fire(world: World): void {
  const { guns, stranger } = world;
  const origin = world.vessel.position;
  const course = bearingTo(origin, stranger.vessel.position);
  guns.stock -= 1;
  guns.readyAt = world.time + config.reloadSeconds;
  guns.salvos.push({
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
  const { stranger } = world;
  const step = config.speed / 3600;
  if (!stranger.destroyed) {
    const target = stranger.vessel.position;
    const flying = salvo.courses.filter((course) => {
      const from = pointAlong(salvo.origin, course, salvo.travelled);
      return missBy(from, course, step, target) > config.hitRange;
    });
    const hits = salvo.courses.length - flying.length;
    salvo.courses = flying;
    salvo.hits += hits;
    stranger.hull -= hits;
    if (stranger.hull <= 0) {
      destroyStranger(world);
      events.push({ type: 'hit' });
      return false;
    }
  }
  salvo.travelled += step;
  if (salvo.travelled < config.range && salvo.courses.length > 0) return true;
  events.push({ type: 'salvo', hits: salvo.hits });
  return false;
}

/** Den korteste avstanden til målet mens granaten flyr rett fram i ett steg. */
function missBy(from: Point, course: number, step: number, target: Point): number {
  const to = pointAlong(from, course, step);
  const along = ((target.x - from.x) * (to.x - from.x) + (target.y - from.y) * (to.y - from.y)) / step ** 2;
  return distance(pointAlong(from, course, step * Math.min(1, Math.max(0, along))), target);
}
