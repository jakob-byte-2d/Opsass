import { describe, expect, test } from 'vitest';
import { sendDrone, setDroneDistance } from '../src/sim/drones';
import { CONFIG } from '../src/sim/config';
import { bearingTo, distance, pointAlong } from '../src/sim/geometry';
import { heatSources } from '../src/sim/infrared';
import { beaconStrength, isRescued, knownSoldier } from '../src/sim/mission';
import { radioStrength, tuneRadio } from '../src/sim/radio';
import { advanceWorld, createWorld, isOver, type World, type WorldEvent } from '../src/sim/world';
import { equippedWorld } from './helpers';

const { mission: config } = CONFIG;

function run(world: World, seconds: number): WorldEvent[] {
  return Array.from({ length: seconds }, () => advanceWorld(world)).flat();
}

/** Skipet stille et stykke sør for soldaten, uten andre i nærheten. */
function near(miles: number): World {
  const world = equippedWorld(1);
  for (const depot of world.depots) depot.position = { x: 500, y: 500 };
  world.strangers[0].vessel.position = { x: 900, y: 0 };
  world.vessel.position = pointAlong(world.mission.soldier, 180, miles);
  return world;
}

function types(events: WorldEvent[]): string[] {
  return events.map((e) => e.type).filter((t) => t !== 'message' && t !== 'heat');
}

test('soldaten er nord på kartet, inne i søkeområdet og et stykke fra stasjonene', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const { mission, stations, depots } = createWorld(seed);
    const { soldier, search } = mission;
    expect(soldier.y).toBeLessThan(0);
    expect(distance(soldier, search.center)).toBeLessThan(search.radius);
    for (const { side, position } of stations) {
      if (side === 'enemy') expect(distance(soldier, position)).toBeGreaterThanOrEqual(config.stationGap);
    }
    for (const { position } of depots) expect(position.y).toBeGreaterThan(0);
  }
});

describe('letingen', () => {
  test('nødsenderen blir sterkere jo nærmere skipet er, og høres bare på sin frekvens', () => {
    const [far, close, out] = [near(40), near(10), near(config.beaconRange + 1)];
    for (const world of [far, close, out]) tuneRadio(world, world.mission.beacon);
    expect(radioStrength(far)).toBeGreaterThan(0);
    expect(radioStrength(close)).toBeGreaterThan(radioStrength(far));
    expect(radioStrength(out)).toBe(0);
    tuneRadio(close, close.radio.operation);
    expect(radioStrength(close)).toBe(0);
  });

  test('soldaten vises ikke før skipet eller en drone har sett dem', () => {
    const world = near(config.sightRange + 0.5);
    expect(types(run(world, 5))).toEqual([]);
    expect(knownSoldier(world)).toBeNull();
    world.vessel.position = pointAlong(world.mission.soldier, 180, config.sightRange - 0.1);
    expect(types(run(world, 5))).toEqual(['located']);
    expect(knownSoldier(world)).toEqual(world.mission.soldier);

    const scouted = near(20);
    setDroneDistance(scouted, 16);
    scouted.vessel.heading = scouted.vessel.orderedCourse = 0;
    sendDrone(scouted);
    expect(types(run(scouted, 600))).toContain('located');
  });

  test('infrarødt gir retningen på kort hold', () => {
    const world = near(config.heatRange - 1);
    expect(heatSources(world)[0].course).toBeCloseTo(bearingTo(world.vessel.position, world.mission.soldier));
    expect(heatSources(near(config.heatRange + 1))).toEqual([]);
  });
});

describe('hjemturen', () => {
  test('soldaten kommer om bord bare når skipet flyr sakte', () => {
    const world = near(0.5);
    world.vessel.speed = world.vessel.orderedSpeed = 80;
    expect(types(run(world, 5))).toEqual(['located', 'tooFast']);
    world.vessel.speed = world.vessel.orderedSpeed = 20;
    expect(types(run(world, 1))).toEqual(['aboard']);
    expect(knownSoldier(world)).toBeNull();
    expect(beaconStrength(world)).toBe(0);
  });

  test('oppdraget er løst på basen, men bare med soldaten om bord', () => {
    const world = near(0.5);
    world.vessel.position = world.mission.base;
    run(world, 5);
    expect(isOver(world)).toBe(false);
    world.mission.aboardAt = world.time;
    expect(isRescued(world)).toBe(true);
    const { time } = world;
    run(world, 10);
    expect(world.time).toBe(time);
    expect(world.defeat).toBeNull();
  });
});
