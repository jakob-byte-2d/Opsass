import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { aimDrone, aimDroneAt, recallDrones, sendDrone, setDroneDistance } from '../src/sim/drones';
import { distance, pointAlong } from '../src/sim/geometry';
import { orderCourse, orderSpeed } from '../src/sim/vessel';
import {
  advanceWorld,
  allDepotsFound,
  contacts,
  createWorld,
  type World,
  type WorldEvent,
} from '../src/sim/world';

const { drones } = CONFIG;
/** Lenge nok til å fly lengst ut, vente og fly hjem. */
const TRIP = Math.ceil(((2 * drones.maxDistance) / drones.speed) * 3600) + drones.waitSeconds + 60;

function run(world: World, seconds: number): WorldEvent[] {
  return Array.from({ length: seconds }, () => advanceWorld(world)).flat();
}

function emptyWorld(): World {
  const world = createWorld(1);
  for (const depot of world.depots) depot.position = { x: 500, y: 500 };
  parkStranger(world, 0, 900);
  return world;
}

function parkStranger(world: World, course: number, miles: number): void {
  const { stranger } = world;
  stranger.vessel.position = pointAlong(world.vessel.position, course, miles);
  stranger.vessel.speed = 0;
  stranger.vessel.maxSpeed = 0;
  stranger.radar.on = false;
  stranger.radarSwitch = Infinity;
}

describe('droner', () => {
  test('flyr ut, venter og kommer hjem, også når skipet har flyttet seg', () => {
    const world = emptyWorld();
    aimDrone(world, 90);
    setDroneDistance(world, drones.maxDistance);
    sendDrone(world);
    expect(world.hangar.ready).toBe(drones.count - 1);
    orderCourse(world.vessel, 200);
    orderSpeed(world.vessel, 20);
    let farthest = 0;
    let events: WorldEvent[] = [];
    for (let i = 0; i < 2 * TRIP && events.length === 0; i++) {
      events = advanceWorld(world);
      const [drone] = world.hangar.out;
      if (drone) farthest = Math.max(farthest, drone.position.x);
    }
    expect(farthest).toBeCloseTo(drones.maxDistance, 0);
    expect(events).toEqual([{ type: 'droneHome' }]);
    expect(world.hangar).toMatchObject({ ready: drones.count, out: [] });
  });

  test('det kan ikke sendes flere enn skipet har', () => {
    const world = emptyWorld();
    for (let i = 0; i < drones.count + 2; i++) sendDrone(world);
    expect(world.hangar.out).toHaveLength(drones.count);
    expect(world.hangar.ready).toBe(0);
  });

  test('avstanden holdes innenfor grensene', () => {
    const world = emptyWorld();
    aimDroneAt(world, pointAlong(world.vessel.position, 45, 99));
    expect(world.hangar).toMatchObject({ course: 45, distance: drones.maxDistance });
    setDroneDistance(world, 0);
    expect(world.hangar.distance).toBe(drones.minDistance);
  });

  test('ser hva et depot er, men skipet må selv dit for å finne det', () => {
    const world = emptyWorld();
    world.depots[0].position = pointAlong(world.vessel.position, 90, 8);
    aimDrone(world, 90);
    setDroneDistance(world, 8);
    sendDrone(world);
    const events = run(world, TRIP);
    expect(events).toContainEqual({ type: 'scouted', number: 1, kind: 'depot' });
    expect(contacts(world)).toMatchObject([{ kind: 'depot', visited: false }]);
    expect(allDepotsFound(world)).toBe(false);
    expect(world.launcher.stock).toBe(CONFIG.missiles.startStock);

    world.vessel.position = world.depots[0].position;
    expect(run(world, 1)).toContainEqual({ type: 'discovered', number: 1, remaining: 2 });
    expect(contacts(world)[0].visited).toBe(true);
  });

  test('ser det fremmede skipet uten å avsløre spilleren', () => {
    const world = emptyWorld();
    parkStranger(world, 90, 10);
    aimDrone(world, 90);
    setDroneDistance(world, 8);
    sendDrone(world);
    expect(run(world, TRIP)).toContainEqual({ type: 'scouted', number: 1, kind: 'vessel' });
    expect(world.stranger.hunt).toBeNull();
    expect(world.hangar.ready).toBe(drones.count);
  });

  test('blir skutt ned hvis den kommer for nær, og skipet leter der', () => {
    const world = emptyWorld();
    parkStranger(world, 90, 10);
    aimDrone(world, 90);
    setDroneDistance(world, 10);
    sendDrone(world);
    expect(run(world, TRIP).map((e) => e.type)).toContain('droneLost');
    expect(world.hangar).toMatchObject({ ready: drones.count - 1, out: [] });
  });

  test('kan kalles hjem før tiden', () => {
    const world = emptyWorld();
    aimDrone(world, 90);
    setDroneDistance(world, drones.maxDistance);
    sendDrone(world);
    run(world, 120);
    const out = distance(world.hangar.out[0].position, world.vessel.position);
    recallDrones(world);
    run(world, Math.ceil((out / drones.speed) * 3600) + 5);
    expect(world.hangar.ready).toBe(drones.count);
  });
});
