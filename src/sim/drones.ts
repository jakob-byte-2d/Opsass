import { CONFIG } from './config';
import { bearingTo, distance, pointAlong, type Point } from './geometry';
import { courseAt, offsetTo } from './vessel';
import { afloat, hunt, isOver, type World, type WorldEvent } from './world';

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
  const shooter = afloat(world).find(
    ({ vessel }) => distance(drone.position, vessel.position) <= config.dangerRange,
  );
  if (!shooter) return false;
  hunt(world, shooter, 'drone', drone.position);
  return true;
}

function scout(world: World, drone: Drone, events: WorldEvent[]): void {
  for (const { track, vessel } of afloat(world)) {
    if (track.scouted || distance(drone.position, vessel.position) > config.sightRange) continue;
    track.scouted = true;
    events.push({ type: 'scouted', position: vessel.position });
  }
}
