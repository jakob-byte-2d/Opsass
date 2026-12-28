import { say } from './codes';
import { CONFIG } from './config';
import { bearingTo, distance, normalizeCourse, pointAlong, type Point } from './geometry';
import type { Station } from './stations';
import { courseAt, offsetTo } from './vessel';
import { afloat, hunt, isOver, type Stranger, type World, type WorldEvent } from './world';

export interface Drone {
  position: Point;
  target: Point;
  /** Kursen den flyr, eller sist fløy. */
  course: number;
  phase: 'out' | 'waiting' | 'home';
  /** Når den slutter å vente ved målet. */
  waitUntil: number;
  /** Om fienden har oppdaget den. Hver drone meldes bare én gang. */
  detected: boolean;
}

export interface Hangar {
  /** Droner som er om bord. */
  ready: number;
  /** Innstillingene for neste drone. Vinkelen er fra baugen, og positiv er styrbord. */
  offset: number;
  distance: number;
  out: Drone[];
}

const config = CONFIG.drones;

export function aimDrone(world: World, course: number): void {
  world.hangar.offset = offsetTo(world.vessel, course);
}

/** Kursen en drone får hvis den sendes nå. */
export function hangarCourse({ vessel, hangar }: World): number {
  return courseAt(vessel, hangar.offset);
}

export function setDroneDistance(world: World, miles: number): void {
  world.hangar.distance = Math.min(
    config.maxDistance,
    Math.max(config.minDistance, Math.round(miles / config.distanceStep) * config.distanceStep),
  );
}

export function sendDrone(world: World): void {
  const { hangar, vessel } = world;
  if (hangar.ready === 0 || isOver(world)) return;
  hangar.ready -= 1;
  hangar.out.push({
    position: vessel.position,
    target: pointAlong(vessel.position, hangarCourse(world), hangar.distance),
    course: hangarCourse(world),
    phase: 'out',
    waitUntil: 0,
    detected: false,
  });
}

export function recallDrones(world: World): void {
  for (const drone of world.hangar.out) drone.phase = 'home';
}

export function advanceDrones(world: World, events: WorldEvent[]): void {
  world.hangar.out = world.hangar.out.filter((drone) => {
    fly(world, drone);
    if (drone.phase === 'home' && distance(drone.position, world.vessel.position) < 0.1) {
      world.hangar.ready += 1;
      events.push({ type: 'droneHome' });
      return false;
    }
    if (isShotDown(world, drone, events)) {
      events.push({ type: 'droneLost' });
      return false;
    }
    scout(world, drone, events);
    return true;
  });
}

function fly(world: World, drone: Drone): void {
  if (drone.phase === 'waiting') {
    if (world.time < drone.waitUntil) return;
    drone.phase = 'home';
  }
  const goal = drone.phase === 'home' ? world.vessel.position : drone.target;
  const left = distance(drone.position, goal);
  const step = Math.min(left, config.speed / 3600);
  if (left > 0) drone.course = bearingTo(drone.position, goal);
  drone.position = pointAlong(drone.position, drone.course, step);
  if (drone.phase === 'out' && left <= config.speed / 3600) {
    drone.phase = 'waiting';
    drone.waitUntil = world.time + config.waitSeconds;
  }
}

/**
 * Et skip eller en stasjon har oppdaget dronen. Den melder hvor dronen kom fra, og den nærmeste
 * patruljen flyr den veien. Fienden vet ikke hvor skipet er, bare hvilken kurs dronen har fløyet.
 */
export function detectDrone(world: World, drone: Drone, observer: Stranger | Station, events: WorldEvent[]): void {
  if (drone.detected) return;
  drone.detected = true;
  const from = normalizeCourse(drone.course + 180);
  say(world, 'droneSeen', observer, from);
  // Spilleren vet det bare fra radioen til fienden.
  if (world.coded.hasKey) events.push({ type: 'droneDetected', from });
  const [nearest] = afloat(world).sort(
    (a, b) => distance(a.vessel.position, drone.position) - distance(b.vessel.position, drone.position),
  );
  if (nearest) hunt(world, nearest, 'drone', pointAlong(drone.position, from, CONFIG.stranger.droneSearch));
}

/** Et skip skyter ned en drone som er nær nok til å se. */
function isShotDown(world: World, drone: Drone, events: WorldEvent[]): boolean {
  const shooter = afloat(world).find(
    ({ vessel }) => distance(drone.position, vessel.position) <= config.dangerRange,
  );
  if (!shooter) return false;
  detectDrone(world, drone, shooter, events);
  say(world, 'drone', shooter);
  return true;
}

function scout(world: World, drone: Drone, events: WorldEvent[]): void {
  for (const { track, vessel } of afloat(world)) {
    if (track.scouted || distance(drone.position, vessel.position) > config.sightRange) continue;
    track.scouted = true;
    events.push({ type: 'scouted', position: vessel.position });
  }
}
