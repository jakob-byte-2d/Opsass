import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { distance, pointAlong, turnBetween } from '../src/sim/geometry';
import { echoPosition, setRadar } from '../src/sim/radar';
import { knownStations, type Station } from '../src/sim/stations';
import { sendDrone, setDroneDistance } from '../src/sim/drones';
import { advanceWorld, createWorld, type World, type WorldEvent } from '../src/sim/world';
import { equippedWorld } from './helpers';

const { stations } = CONFIG;
const ROUND = 360 / CONFIG.radar.degreesPerSecond;

function run(world: World, seconds: number): WorldEvent[] {
  return Array.from({ length: seconds }, () => advanceWorld(world)).flat();
}

/** Én stasjon et sted sett fra spilleren, og det fremmede skipet stille langt unna. */
function worldWith(side: Station['side'], course: number, miles: number, world = equippedWorld(1)): World {
  world.stations = [
    { id: 1, side, position: pointAlong(world.vessel.position, course, miles), beam: 0, found: side === 'ally', lastSaw: null },
  ];
  for (const depot of world.depots) depot.position = { x: 500, y: 500 };
  parkStranger(world, { x: 300, y: 0 });
  return world;
}

/** Bare ett fremmed skip, som står stille. */
function parkStranger(world: World, position: { x: number; y: number }): void {
  world.strangers = [world.strangers[0]];
  const [stranger] = world.strangers;
  stranger.vessel.position = position;
  stranger.vessel.speed = stranger.vessel.maxSpeed = 0;
  stranger.radar.on = false;
  stranger.radarSwitch = Infinity;
}

test('bare de allierte er kjent fra start, og ingen dekker et depot', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const world = createWorld(seed);
    expect(world.stations).toHaveLength(stations.zones.length);
    expect(knownStations(world).every((s) => s.side === 'ally')).toBe(true);
    for (const { position, side } of world.stations) {
      for (const depot of world.depots) expect(distance(position, depot.position)).toBeGreaterThanOrEqual(stations.depotGap);
      if (side === 'enemy') expect(distance(position, world.vessel.position)).toBeGreaterThan(CONFIG.radar.exposureRange);
    }
  }
});

describe('allierte stasjoner', () => {
  test('viser det fremmede skipet, også uten egen radar og uten å avsløre spilleren', () => {
    const world = worldWith('ally', 0, 30, createWorld(1));
    const place = pointAlong(world.stations[0].position, 90, 8);
    parkStranger(world, place);
    const events = run(world, 2 * ROUND);
    expect(events.filter((e) => e.type === 'contact')).toHaveLength(1);
    expect(world.echoes.length).toBeGreaterThanOrEqual(2);
    for (const echo of world.echoes) {
      expect(echo.shared).toBe(true);
      expect(distance(echoPosition(echo), place)).toBeLessThan(1);
    }
    expect(world.strangers[0].hunt).toBeNull();
    expect(world.bearings).toEqual([]);
  });

  test('ser ikke lenger enn rekkevidden, og melder ikke spilleren', () => {
    const world = worldWith('ally', 0, 3);
    parkStranger(world, pointAlong(world.stations[0].position, 0, stations.allyRange + 1));
    run(world, 2 * ROUND);
    expect(world.echoes).toEqual([]);
  });
});

describe('fiendtlige stasjoner', () => {
  test('sender skipet mot spilleren når den er innenfor rekkevidden', () => {
    const near = worldWith('enemy', 40, stations.enemyRange - 0.5);
    const events = run(near, ROUND + 1);
    expect(events.filter((e) => e.type === 'tracked')).toHaveLength(1);
    expect(near.strangers[0].hunt?.clue).toBe('station');
    expect(near.strangers[0].target).toEqual(near.vessel.position);
    // Varselet kommer én gang, ikke hver runde.
    expect(run(near, 5 * ROUND).filter((e) => e.type === 'tracked')).toEqual([]);

    const far = worldWith('enemy', 40, stations.enemyRange + 0.5);
    run(far, ROUND + 1);
    expect(far.strangers[0].hunt).toBeNull();
  });

  test('høres lenger unna enn den ser, men bare med lytting om bord', () => {
    const world = worldWith('enemy', 40, stations.enemyRange + 5);
    run(world, ROUND + 1);
    expect(world.bearings).toHaveLength(1);
    expect(Math.abs(turnBetween(40, world.bearings[0].course))).toBeLessThanOrEqual(CONFIG.listening.errorMax + 0.5);

    const deaf = worldWith('enemy', 40, 5, createWorld(1));
    const events = run(deaf, ROUND + 1);
    expect(deaf.bearings).toEqual([]);
    expect(events.filter((e) => e.type === 'tracked')).toEqual([]);
    expect(deaf.strangers[0].hunt?.clue).toBe('station');
  });

  test('to radarer gir hver sin linje', () => {
    const world = worldWith('enemy', 40, 15);
    world.stations.push({ ...world.stations[0], id: 2, position: pointAlong(world.vessel.position, 300, 15) });
    run(world, 4 * ROUND);
    expect(new Set(world.bearings.map((b) => b.source))).toEqual(new Set([1, 2]));
    expect(world.bearings).toHaveLength(4);
  });

  test('kommer på kartet når egen radar eller en drone finner den, men ikke av å fly forbi', () => {
    const world = worldWith('enemy', 40, 2);
    run(world, 2 * ROUND);
    expect(knownStations(world)).toEqual([]);
    setRadar(world, true);
    expect(run(world, ROUND + 1).filter((e) => e.type === 'uncovered')).toHaveLength(1);
    expect(knownStations(world)).toHaveLength(1);

    const scouted = worldWith('enemy', 0, 15);
    setDroneDistance(scouted, 14);
    sendDrone(scouted);
    expect(run(scouted, 1200).map((e) => e.type)).toContain('uncovered');
  });

  test('sender bare det nærmeste skipet', () => {
    const world = worldWith('enemy', 40, 5);
    const far = createWorld(1).strangers[2];
    world.strangers = [far, { ...world.strangers[0], vessel: { ...world.strangers[0].vessel, position: { x: 30, y: 50 } } }];
    run(world, ROUND + 1);
    expect(world.strangers.map((s) => s.hunt?.clue)).toEqual([undefined, 'station']);
  });
});
