import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { aimDrone, recallDrones, sendDrone, setDroneDistance } from '../src/sim/drones';
import { distance, pointAlong } from '../src/sim/geometry';
import { orderCourse, orderSpeed } from '../src/sim/vessel';
import {
  advanceWorld,
  type World,
  type WorldEvent,
} from '../src/sim/world';
import { equippedWorld } from './helpers';

const { drones } = CONFIG;
/** Lenge nok til å fly lengst ut, vente og fly hjem. */
const TRIP = Math.ceil(((2 * drones.maxDistance) / drones.speed) * 3600) + drones.waitSeconds + 60;

function run(world: World, seconds: number): WorldEvent[] {
  return Array.from({ length: seconds }, () => advanceWorld(world)).flat();
}

function emptyWorld(): World {
  const world = equippedWorld(1);
  for (const depot of world.depots) depot.position = { x: 500, y: 500 };
  parkStranger(world, 0, 900);
  return world;
}

function parkStranger(world: World, course: number, miles: number): void {
  const [stranger] = world.strangers;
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
    orderSpeed(world.vessel, 80);
    let farthest = 0;
    let events: WorldEvent[] = [];
    for (let i = 0; i < 2 * TRIP && events.length === 0; i++) {
      events = advanceWorld(world).filter((e) => !['message', 'intercepted'].includes(e.type));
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
    setDroneDistance(world, 999);
    expect(world.hangar.distance).toBe(drones.maxDistance);
    setDroneDistance(world, 0);
    expect(world.hangar.distance).toBe(drones.minDistance);
  });

  test('ser det fremmede skipet uten å avsløre spilleren', () => {
    const world = emptyWorld();
    parkStranger(world, 90, 20);
    aimDrone(world, 90);
    setDroneDistance(world, 16);
    sendDrone(world);
    expect(run(world, TRIP)).toContainEqual(expect.objectContaining({ type: 'scouted' }));
    expect(world.strangers[0].hunt).toBeNull();
    expect(world.hangar.ready).toBe(drones.count);
  });

  test('blir skutt ned hvis den kommer for nær, og skipet leter der', () => {
    const world = emptyWorld();
    parkStranger(world, 90, 20);
    aimDrone(world, 90);
    setDroneDistance(world, 20);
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
