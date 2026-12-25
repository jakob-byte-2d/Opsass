import { CONFIG } from './config';
import { bearingTo, distance, normalizeCourse, pointAlong, type Point } from './geometry';
import { hunt, see, type World, type WorldEvent } from './world';

export interface Drone {
  position: Point;
  target: Point;
  phase: 'out' | 'waiting' | 'home';
  /** Når den slutter å vente ved målet. */
  waitUntil: number;
}

export interface Hangar {
  /** Droner som er om bord. */
  ready: number;
  /** Innstillingene for neste drone. */
  course: number;
  distance: number;
  out: Drone[];
}

const config = CONFIG.drones;

export function aimDrone(world: World, course: number): void {
  world.hangar.course = normalizeCourse(Math.round(course));
}

export function setDroneDistance(world: World, miles: number): void {
  world.hangar.distance = Math.min(
    config.maxDistance,
    Math.max(config.minDistance, Math.round(miles)),
  );
}

export function aimDroneAt(world: World, target: Point): void {
  aimDrone(world, bearingTo(world.vessel.position, target));
  setDroneDistance(world, distance(world.vessel.position, target));
}

export function sendDrone(world: World): void {
  const { hangar, vessel } = world;
  if (hangar.ready === 0 || world.defeat) return;
  hangar.ready -= 1;
  hangar.out.push({
    position: vessel.position,
    target: pointAlong(vessel.position, hangar.course, hangar.distance),
    phase: 'out',
    waitUntil: 0,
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
    if (isShotDown(world, drone)) {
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
  drone.position = pointAlong(drone.position, bearingTo(drone.position, goal), step);
  if (drone.phase === 'out' && left <= config.speed / 3600) {
    drone.phase = 'waiting';
    drone.waitUntil = world.time + config.waitSeconds;
  }
}

/** Mannskapet ser hvor dronen ble skutt ned, og leter der. */
function isShotDown(world: World, drone: Drone): boolean {
  const { stranger } = world;
  if (stranger.destroyed) return false;
  if (distance(drone.position, stranger.vessel.position) > config.dangerRange) return false;
  hunt(world, 'drone', drone.position);
  return true;
}

/** Dronen ser hva noe er, men et depot må besøkes av skipet for å regnes som funnet. */
function scout(world: World, drone: Drone, events: WorldEvent[]): void {
  for (const { position, track } of world.depots) {
    if (track.identified || distance(drone.position, position) > config.sightRange) continue;
    see(world, track, position);
    track.identified = true;
    events.push({ type: 'scouted', number: track.number!, kind: 'depot' });
  }
  const { stranger } = world;
  const there = stranger.vessel.position;
  if (stranger.destroyed || distance(drone.position, there) > config.sightRange) return;
  see(world, stranger.track, there);
  if (stranger.track.identified) return;
  stranger.track.identified = true;
  events.push({ type: 'scouted', number: stranger.track.number!, kind: 'vessel' });
}
