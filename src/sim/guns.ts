import { CONFIG } from './config';
import { distance, normalizeCourse, pointAlong, type Point } from './geometry';
import { randomNormal } from './random';
import { destroyStranger, type World, type WorldEvent } from './world';

/** Kanonene er til kort hold. De treffer dit de peker, og følger ikke målet. */
export interface Guns {
  course: number;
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
  return { course: 0, stock: config.startStock, readyAt: 0, salvos: [] };
}

export function aimGuns(world: World, course: number): void {
  world.guns.course = normalizeCourse(Math.round(course));
}

export function canFire(world: World): boolean {
  const { stock, readyAt } = world.guns;
  return stock > 0 && world.time >= readyAt && world.defeat === null;
}

export function fireGuns(world: World): void {
  if (!canFire(world)) return;
  const { guns } = world;
  guns.stock -= 1;
  guns.readyAt = world.time + config.reloadSeconds;
  guns.salvos.push({
    origin: world.vessel.position,
    courses: Array.from({ length: config.shells }, () =>
      normalizeCourse(guns.course + randomNormal(world) * config.spread),
    ),
    travelled: 0,
    hits: 0,
  });
}

export function advanceGuns(world: World, events: WorldEvent[]): void {
  world.guns.salvos = world.guns.salvos.filter((salvo) => fly(world, salvo, events));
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
