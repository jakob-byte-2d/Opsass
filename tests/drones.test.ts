import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { aimDrone, recallDrones, sendDrone, setDroneDistance } from '../src/sim/drones';
import { bearingTo, distance, pointAlong } from '../src/sim/geometry';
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
      events = advanceWorld(world).filter((e) => e.type !== 'intercepted');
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

  test('blir skutt ned hvis den kommer for nær, og skipet leter der den kom fra', () => {
    const world = emptyWorld();
    parkStranger(world, 90, 20);
    aimDrone(world, 90);
    setDroneDistance(world, 20);
    sendDrone(world);
    let events: WorldEvent[] = [];
    while (world.hangar.out.length > 0) events = advanceWorld(world);
    expect(events.map((e) => e.type)).toEqual(expect.arrayContaining(['droneDetected', 'droneLost']));
    expect(world.strangers[0].hunt?.clue).toBe('drone');
    expect(bearingTo(world.strangers[0].vessel.position, world.strangers[0].target)).toBeCloseTo(270, 0);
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

describe('fienden oppdager en drone', () => {
  /** En fiendtlig stasjon øst for spilleren, og en drone som flyr forbi den. */
  function overStation(miles: number): World {
    const world = emptyWorld();
    world.stations = [
      { id: 1, side: 'enemy', position: { x: 40, y: world.vessel.position.y - miles }, beam: 0, found: false, lastSaw: null },
    ];
    aimDrone(world, 90);
    setDroneDistance(world, 80);
    sendDrone(world);
    return world;
  }

  test('stasjonen melder retningen én gang, og bare den nærmeste patruljen undersøker', () => {
    const world = overStation(CONFIG.stations.droneRange - 3);
    const [stranger] = world.strangers;
    parkStranger(world, 90, 150);
    const near = structuredClone(stranger);
    near.id = 2;
    near.vessel.position = { x: 40, y: world.vessel.position.y - 60 };
    world.strangers.push(near);
    const events = run(world, TRIP);
    const detected = events.filter((e) => e.type === 'droneDetected');
    expect(detected).toHaveLength(1);
    expect(detected[0].from).toBeCloseTo(270);
    const messages = events.flatMap((e) => (e.type === 'intercepted' && e.intercept.message ? [e.intercept.message] : []));
    expect(messages.filter((m) => m.kind === 'droneSeen')).toMatchObject([{ speaker: 'station', from: detected[0].from, cell: null }]);
    expect(messages.filter((m) => m.kind === 'investigate')).toMatchObject([{ speaker: 2 }]);
    expect(world.strangers.map((s) => s.hunt?.clue)).toEqual([undefined, 'drone']);
    // Målet ligger på kursen dronen fløy, tilbake mot spilleren.
    expect(near.target.y).toBeCloseTo(world.vessel.position.y);
    expect(near.target.x).toBeLessThan(40);
  });

  test('en drone utenfor rekkevidden blir ikke oppdaget', () => {
    const world = overStation(CONFIG.stations.droneRange + 1);
    expect(run(world, TRIP).map((e) => e.type)).not.toContain('droneDetected');
    expect(world.strangers[0].hunt).toBeNull();
  });

  test('radaren til en patrulje ser den, og uten nøkkelen får ikke spilleren vite det', () => {
    const world = emptyWorld();
    world.coded.hasKey = false;
    parkStranger(world, 90, 30);
    const [stranger] = world.strangers;
    stranger.radar.on = true;
    stranger.vessel.position.y -= CONFIG.stranger.droneRange - 1;
    aimDrone(world, 90);
    setDroneDistance(world, 60);
    sendDrone(world);
    expect(run(world, TRIP).map((e) => e.type)).not.toContain('droneDetected');
    expect(stranger.hunt?.clue).toBe('drone');
  });

  test('patruljen flyr fram, finner ikke noe og går tilbake til patruljen', () => {
    const world = overStation(5);
    // Spilleren er langt borte når patruljen kommer.
    run(world, 900);
    world.vessel.position = { x: -170, y: 170 };
    world.stations = [];
    const [stranger] = world.strangers;
    stranger.vessel.position = { x: 40, y: 100 };
    stranger.vessel.maxSpeed = 80;
    const events = run(world, CONFIG.stranger.droneMemorySeconds);
    const kinds = events.flatMap((e) => (e.type === 'intercepted' ? [e.intercept.message?.kind] : []));
    expect(kinds).toContain('clear');
    expect(kinds).not.toContain('lost');
  });
});
