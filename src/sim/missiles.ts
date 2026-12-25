import { CONFIG } from './config';
import { bearingTo, distance, normalizeCourse, pointAlong, turnBetween, type Point } from './geometry';
import { destroyStranger, hunt, type World, type WorldEvent } from './world';

/** Innstillingene for neste skudd. */
export interface Launcher {
  /** Missiler som er igjen. */
  stock: number;
  course: number;
  /** Hvor langt missilet flyr før det begynner å søke. */
  seekFrom: number;
}

export interface Missile {
  position: Point;
  course: number;
  seekFrom: number;
  travelled: number;
  phase: 'cruising' | 'seeking' | 'locked';
}

const config = CONFIG.missiles;

export function aimMissile(world: World, course: number): void {
  world.launcher.course = normalizeCourse(Math.round(course));
}

export function setSeekDistance(world: World, miles: number): void {
  const rounded = Math.round(miles / config.seekStep) * config.seekStep;
  world.launcher.seekFrom = Math.min(config.maxSeekFrom, Math.max(config.minSeekFrom, rounded));
}

/** Retter skuddet mot et punkt. Søket begynner litt før, så målet kommer inn i synsfeltet. */
export function aimMissileAt(world: World, target: Point): void {
  const from = world.vessel.position;
  aimMissile(world, bearingTo(from, target));
  setSeekDistance(world, distance(from, target) - config.seekerRange / 2);
}

export function canLaunch(world: World): boolean {
  return world.launcher.stock > 0 && world.caughtBy === null;
}

export function launchMissile(world: World): void {
  if (!canLaunch(world)) return;
  const { launcher, vessel } = world;
  launcher.stock -= 1;
  world.missiles.push({
    position: vessel.position,
    course: launcher.course,
    seekFrom: launcher.seekFrom,
    travelled: 0,
    phase: 'cruising',
  });
}

export function advanceMissiles(world: World, events: WorldEvent[]): void {
  world.missiles = world.missiles.filter((missile) => fly(world, missile, events));
}

/** Flytter ett missil ett sekund, og sier om det fortsatt er i luften. */
function fly(world: World, missile: Missile, events: WorldEvent[]): boolean {
  const { stranger } = world;
  const target = stranger.vessel.position;
  const targetCourse = bearingTo(missile.position, target);

  if (missile.phase === 'cruising' && missile.travelled >= missile.seekFrom) {
    missile.phase = 'seeking';
    // Søkeren er en liten radar. Den kan høres, og peker tilbake mot den som skjøt.
    const audible = distance(missile.position, target) <= CONFIG.radar.exposureRange;
    if (audible && !stranger.destroyed) {
      hunt(world, 'missile', pointAlong(target, bearingTo(target, missile.position), CONFIG.stranger.chaseBearing));
    }
  }
  if (missile.phase === 'seeking' && !stranger.destroyed) {
    const inView = Math.abs(turnBetween(missile.course, targetCourse)) <= config.seekerField / 2;
    if (inView && distance(missile.position, target) <= config.seekerRange) {
      missile.phase = 'locked';
      events.push({ type: 'locked' });
    }
  }
  if (missile.phase === 'locked') {
    const turn = turnBetween(missile.course, targetCourse);
    const limit = config.turnPerSecond;
    missile.course = normalizeCourse(missile.course + Math.max(-limit, Math.min(limit, turn)));
  }

  const step = config.speed / 3600;
  missile.position = pointAlong(missile.position, missile.course, step);
  missile.travelled += step;

  if (missile.phase === 'locked' && !stranger.destroyed) {
    if (distance(missile.position, target) <= config.hitRange) {
      destroyStranger(world);
      events.push({ type: 'hit' });
      return false;
    }
  }
  const reach = missile.seekFrom + config.seekLength + (missile.phase === 'locked' ? config.lockedLength : 0);
  if (missile.travelled < reach) return true;
  events.push({ type: 'missed' });
  return false;
}
