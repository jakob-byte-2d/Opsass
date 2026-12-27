import { CONFIG } from './config';
import { bearingTo, distance, normalizeCourse, pointAlong, turnBetween, type Point } from './geometry';
import { courseAt, offsetTo } from './vessel';
import { afloat, destroyStranger, hunt, isOver, type World, type WorldEvent } from './world';

/** Innstillingene for neste skudd. */
export interface Launcher {
  /** Missiler som er igjen. */
  stock: number;
  /** Vinkelen fra baugen. Positiv er styrbord. */
  offset: number;
  /** Hvor langt missilet flyr før det begynner å søke. */
  seekFrom: number;
}

export interface Missile {
  position: Point;
  course: number;
  seekFrom: number;
  travelled: number;
  phase: 'cruising' | 'seeking' | 'locked';
  /** Skipet det har låst på. */
  target: number | null;
}

const config = CONFIG.missiles;

export function aimMissile(world: World, course: number): void {
  world.launcher.offset = offsetTo(world.vessel, course);
}

/** Kursen et missil får hvis det skytes nå. */
export function launcherCourse({ vessel, launcher }: World): number {
  return courseAt(vessel, launcher.offset);
}

export function setSeekDistance(world: World, miles: number): void {
  const rounded = Math.round(miles / config.seekStep) * config.seekStep;
  world.launcher.seekFrom = Math.min(config.maxSeekFrom, Math.max(config.minSeekFrom, rounded));
}

export function canLaunch(world: World): boolean {
  return world.launcher.stock > 0 && !isOver(world);
}

export function launchMissile(world: World): void {
  if (!canLaunch(world)) return;
  const { launcher, vessel } = world;
  launcher.stock -= 1;
  world.missiles.push({
    position: vessel.position,
    course: launcherCourse(world),
    seekFrom: launcher.seekFrom,
    travelled: 0,
    phase: 'cruising',
    target: null,
  });
}

export function advanceMissiles(world: World, events: WorldEvent[]): void {
  world.missiles = world.missiles.filter((missile) => fly(world, missile, events));
}

/** Flytter ett missil ett sekund, og sier om det fortsatt er i luften. */
function fly(world: World, missile: Missile, events: WorldEvent[]): boolean {
  if (missile.phase === 'cruising' && missile.travelled >= missile.seekFrom) {
    missile.phase = 'seeking';
    // Søkeren er en liten radar. Den kan høres, og peker tilbake mot den som skjøt.
    for (const stranger of afloat(world)) {
      const there = stranger.vessel.position;
      if (distance(missile.position, there) > CONFIG.radar.exposureRange) continue;
      const back = bearingTo(there, missile.position);
      hunt(world, stranger, 'missile', pointAlong(there, back, CONFIG.stranger.chaseBearing));
    }
  }
  if (missile.phase === 'seeking') {
    const inView = afloat(world)
      .map(({ id, vessel }) => ({
        id,
        miles: distance(missile.position, vessel.position),
        angle: turnBetween(missile.course, bearingTo(missile.position, vessel.position)),
      }))
      .filter(({ miles, angle }) => miles <= config.seekerRange && Math.abs(angle) <= config.seekerField / 2)
      .sort((a, b) => a.miles - b.miles);
    if (inView.length > 0) {
      missile.phase = 'locked';
      missile.target = inView[0].id;
      events.push({ type: 'locked' });
    }
  }
  // Er målet ødelagt av noe annet, flyr missilet rett fram til det er tomt.
  const target = afloat(world).find((s) => s.id === missile.target);
  if (target) {
    const turn = turnBetween(missile.course, bearingTo(missile.position, target.vessel.position));
    const limit = config.turnPerSecond;
    missile.course = normalizeCourse(missile.course + Math.max(-limit, Math.min(limit, turn)));
  }

  const step = config.speed / 3600;
  missile.position = pointAlong(missile.position, missile.course, step);
  missile.travelled += step;

  if (target && distance(missile.position, target.vessel.position) <= config.hitRange) {
    destroyStranger(target);
    events.push({ type: 'hit' });
    return false;
  }
  const reach = missile.seekFrom + config.seekLength + (missile.phase === 'locked' ? config.lockedLength : 0);
  if (missile.travelled < reach) return true;
  events.push({ type: 'missed' });
  return false;
}
