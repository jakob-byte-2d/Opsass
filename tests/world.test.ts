import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { bearingTo, distance, pointAlong, turnBetween } from '../src/sim/geometry';
import { orderCourse, orderSpeed } from '../src/sim/vessel';
import {
  advanceWorld,
  createWorld,
  sights,
  type World,
  type WorldEvent,
} from '../src/sim/world';
import { cellOf } from '../src/sim/grid';
import { quietWorld } from './helpers';
import { sendDrone } from '../src/sim/drones';
import { setFreeFire } from '../src/sim/guns';
import { setRadar, setReach } from '../src/sim/radar';

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const { radar } = CONFIG;
const ROUND = 360 / radar.degreesPerSecond;

function run(world: World, seconds: number): WorldEvent[] {
  return withoutSensors(Array.from({ length: seconds }, () => advanceWorld(world)).flat());
}

/** Legger det fremmede skipet stille et sted, med eller uten radar. */
function placeStranger(world: World, course: number, miles: number, radarOn: boolean): void {
  const [stranger] = world.strangers;
  stranger.vessel.position = pointAlong(world.vessel.position, course, miles);
  stranger.vessel.speed = 0;
  stranger.target = pointAlong(stranger.vessel.position, course, 50);
  stranger.radar.on = radarOn;
  stranger.radarSwitch = Infinity;
}

/** Hendelsene fra radar, lytting og syn. Radio og infrarødt har egne tester. */
function withoutSensors(events: WorldEvent[]): WorldEvent[] {
  return events.filter((e) => e.type !== 'heat' && !['contact', 'intercepted'].includes(e.type));
}

/** En verden der ingen andre er i nærheten. */
function emptyWorld(): World {
  const world = quietWorld(1);
  placeStranger(world, 0, 900, false);
  return world;
}

test('peiling er motsatt av pointAlong', () => {
  const from = { x: 3, y: -4 };
  for (const course of [0, 45, 90, 200, 359]) {
    expect(bearingTo(from, pointAlong(from, course, 5))).toBeCloseTo(course);
  }
});

describe('reisen', () => {
  test('samme frø gir samme kart, og ulike frø gir ulike', () => {
    expect(createWorld(5)).toEqual(createWorld(5));
    expect(createWorld(5).stations).not.toEqual(createWorld(6).stations);
  });

  test('begynner nederst med alle systemene fulle og ingen markeringer', () => {
    const { missiles, guns, drones, hull, threats } = CONFIG;
    for (const seed of SEEDS) {
      const world = createWorld(seed);
      expect(cellOf(world.vessel.position).row).toBe(22);
      expect([world.launcher.stock, world.guns.stock, world.hangar.ready]).toEqual([
        missiles.startStock,
        guns.startStock,
        drones.count,
      ]);
      expect([world.hull, world.decoys.stock]).toEqual([hull.full, threats.decoys]);
      expect(world.marks).toEqual([]);
    }
  });
});

describe('lytting', () => {
  const { exposureRange } = CONFIG.radar;
  const { errorMax, logSeconds, keepSeconds } = CONFIG.listening;

  test('gir retning til en fremmed radar, med begrenset feil', () => {
    for (const course of [0, 90, 200, 359]) {
      const world = emptyWorld();
      placeStranger(world, course, 20, true);
      const events = run(world, ROUND + 1);
      expect(events).toHaveLength(1);
      expect(events[0].type).toBe('signal');
      const error = turnBetween(course, world.bearings[0].course);
      expect(Math.abs(error)).toBeLessThanOrEqual(errorMax + 0.5);
    }
  });

  test('hører ikke en radar som er av eller for langt unna', () => {
    const silent = emptyWorld();
    placeStranger(silent, 90, 10, false);
    run(silent, 2 * ROUND);
    expect(silent.bearings).toEqual([]);

    const far = emptyWorld();
    placeStranger(far, 90, exposureRange + 2, true);
    run(far, 2 * ROUND);
    expect(far.bearings).toEqual([]);
  });

  test('viser ikke skipet på kartet', () => {
    const world = emptyWorld();
    placeStranger(world, 90, 20, true);
    run(world, 3 * ROUND);
    expect(sights(world)).toEqual([]);
  });

  test('den nyeste linja oppdateres, og eldre linjer blir stående med avstand i tid', () => {
    const world = emptyWorld();
    // Skipet følger det fremmede på avstand, så det aldri blir sett.
    for (let i = 0; i < 1800; i++) {
      placeStranger(world, 90, 20, true);
      advanceWorld(world);
    }
    const times = world.bearings.map((b) => b.time);
    expect(times.length).toBeGreaterThan(4);
    expect(times.length).toBeLessThan(8);
    for (let i = 1; i < times.length - 1; i++) {
      expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(logSeconds);
    }
    expect(world.time - times.at(-1)!).toBeLessThanOrEqual(ROUND);

    placeStranger(world, 90, 900, false);
    run(world, keepSeconds + 1);
    expect(world.bearings).toEqual([]);
  });
});

describe('det fremmede skipet', () => {
  const { huntSpeed, memorySeconds, sightRange, radarRange } = CONFIG.stranger;

  test('starter langt fra spilleren', () => {
    for (const seed of SEEDS) {
      const world = createWorld(seed);
      expect(world.strangers).toHaveLength(CONFIG.stranger.areas.length);
      for (const { vessel, id } of world.strangers) {
        expect(distance(world.vessel.position, vessel.position)).toBeGreaterThanOrEqual(100);
        const { from, to } = CONFIG.stranger.areas[id];
        expect(vessel.position.y).toBeGreaterThanOrEqual(from);
        expect(vessel.position.y).toBeLessThan(to);
      }
    }
  });

  test('jakter når det hører spillerens radar, og flyr mot den', () => {
    const world = emptyWorld();
    placeStranger(world, 90, 38, false);
    run(world, ROUND);
    expect(world.strangers[0].hunt).toBeNull();
    setRadar(world, true);
    run(world, ROUND + 1);
    expect(world.strangers[0].hunt?.clue).toBe('heard');
    const before = distance(world.vessel.position, world.strangers[0].vessel.position);
    run(world, 900);
    expect(world.strangers[0].vessel.speed).toBe(huntSpeed);
    expect(distance(world.vessel.position, world.strangers[0].vessel.position)).toBeLessThan(before - 1);
  });

  test('ser spilleren med egen radar bare på kort hold', () => {
    const near = emptyWorld();
    placeStranger(near, 90, radarRange - 0.3, true);
    run(near, ROUND + 1);
    expect(near.strangers[0].hunt?.clue).toBe('seen');

    const far = emptyWorld();
    placeStranger(far, 90, radarRange + 1, true);
    run(far, ROUND + 1);
    expect(far.strangers[0].hunt).toBeNull();
  });

  test('gir opp når det ikke får nye spor', () => {
    const world = emptyWorld();
    placeStranger(world, 90, 45, false);
    setReach(world, radar.range);
    setRadar(world, true);
    run(world, ROUND + 1);
    expect(world.strangers[0].hunt).not.toBeNull();
    setRadar(world, false);
    run(world, memorySeconds + 1);
    expect(world.strangers[0].hunt).toBeNull();
  });

  test('vises aldri på kartet av å være nær, men en drone viser det', () => {
    const world = emptyWorld();
    placeStranger(world, 90, sightRange - 0.2, false);
    const events = run(world, 1);
    expect(events).toContainEqual({ type: 'sighted' });
    expect(sights(world)).toEqual([]);
    sendDrone(world);
    advanceWorld(world);
    expect(sights(world)).toMatchObject([{ kind: 'vessel' }]);
  });

  test('tar igjen et skip som ligger stille med radaren på, og da stopper spillet', () => {
    const world = emptyWorld();
    placeStranger(world, 90, 12, false);
    world.strangers[0].stock = 0;
    world.strangers[0].guns.stock = 0;
    setFreeFire(world, false);
    setRadar(world, true);
    const events = run(world, 2 * 3600);
    expect(events.at(-1)).toEqual({ type: 'caught' });
    expect(world.defeat).toBe('heard');
    const { time } = world;
    expect(run(world, 10)).toEqual([]);
    expect(world.time).toBe(time);
  });

  test('kan ikke ta igjen et skip som flyr fra det i full fart', () => {
    const world = emptyWorld();
    placeStranger(world, 90, 4, true);
    orderCourse(world.vessel, 270);
    world.vessel.heading = 270;
    orderSpeed(world.vessel, CONFIG.fullSpeed);
    run(world, 2 * 3600);
    expect(world.defeat).toBeNull();
    expect(distance(world.vessel.position, world.strangers[0].vessel.position)).toBeGreaterThan(10);
  });

  test('kan ikke ta spilleren etter at soldaten er hjemme', () => {
    const world = emptyWorld();
    world.mission.aboardAt = 0;
    placeStranger(world, 90, 0.3, false);
    run(world, 60);
    expect(world.defeat).toBeNull();
  });
});

test('samme frø og samme ordrer gir samme spill', () => {
  const play = () => {
    const world = quietWorld(12);
    setRadar(world, true);
    orderSpeed(world.vessel, 13);
    run(world, 3600);
    return world;
  };
  expect(play()).toEqual(play());
});
