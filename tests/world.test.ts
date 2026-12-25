import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { bearingTo, distance, pointAlong } from '../src/sim/geometry';
import { orderCourse, orderSpeed } from '../src/sim/vessel';
import {
  advanceWorld,
  contacts,
  createWorld,
  setRadar,
  type World,
  type WorldEvent,
} from '../src/sim/world';

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const { depots, radar } = CONFIG;
const ROUND = 360 / radar.degreesPerSecond;

function run(world: World, seconds: number): WorldEvent[] {
  return Array.from({ length: seconds }, () => advanceWorld(world)).flat();
}

/** En verden der depotene ligger på faste steder rundt skipet. */
function worldWith(...places: [course: number, miles: number][]): World {
  const world = createWorld(1);
  world.depots.forEach((depot, i) => {
    const [course, miles] = places[i] ?? [180, 500];
    depot.position = pointAlong({ x: 0, y: 0 }, course, miles);
  });
  return world;
}

test('peiling er motsatt av pointAlong', () => {
  const from = { x: 3, y: -4 };
  for (const course of [0, 45, 90, 200, 359]) {
    expect(bearingTo(from, pointAlong(from, course, 5))).toBeCloseTo(course);
  }
});

describe('depoter', () => {
  test('samme frø gir samme kart, og ulike frø gir ulike', () => {
    expect(createWorld(5)).toEqual(createWorld(5));
    expect(createWorld(5).depots).not.toEqual(createWorld(6).depots);
  });

  test('ligger utenfor radaren fra start, men i overkommelig avstand fra hverandre', () => {
    for (const seed of SEEDS) {
      const world = createWorld(seed);
      const chain = [world.vessel.position, ...world.depots.map((d) => d.position)];
      expect(chain).toHaveLength(depots.count + 1);
      for (let i = 1; i < chain.length; i++) {
        expect(distance(chain[0], chain[i])).toBeGreaterThan(radar.range);
        expect(distance(chain[i - 1], chain[i])).toBeLessThanOrEqual(depots.maxStep + 1e-9);
        for (let j = 0; j < i; j++) {
          expect(distance(chain[j], chain[i])).toBeGreaterThanOrEqual(depots.minSeparation - 1e-9);
        }
      }
    }
  });

  test('kartet er tomt fra start', () => {
    expect(contacts(createWorld(1))).toEqual([]);
  });

  test('blir funnet når skipet kommer nær, også uten radar', () => {
    const world = worldWith([90, 3]);
    orderCourse(world.vessel, 90);
    world.vessel.heading = 90;
    orderSpeed(world.vessel, 20);
    expect(run(world, 900)).toEqual([{ type: 'discovered', number: 1, remaining: 2 }]);
    expect(contacts(world)).toMatchObject([{ number: 1, discovered: true, lastEcho: null }]);
  });
});

describe('radar', () => {
  test('ser ingenting når den er av', () => {
    const world = worldWith([90, 5]);
    expect(run(world, 2 * ROUND)).toEqual([]);
    expect(contacts(world)).toEqual([]);
  });

  test('gir én kontakt når strålen passerer, og nytt ekko hver runde', () => {
    const world = worldWith([90, 5]);
    setRadar(world, true);
    const quarter = 90 / radar.degreesPerSecond;
    expect(run(world, quarter - 1)).toEqual([]);
    expect(run(world, 3)).toEqual([{ type: 'contact', number: 1 }]);
    const first = contacts(world)[0].lastEcho!;
    expect(run(world, ROUND)).toEqual([]);
    expect(contacts(world)[0].lastEcho).toBe(first + ROUND);
    expect(contacts(world)[0].discovered).toBe(false);
  });

  test('treffer i alle retninger, også rett mot nord', () => {
    for (let course = 0; course < 360; course += 7) {
      const world = worldWith([course, 5]);
      setRadar(world, true);
      expect(run(world, ROUND + 1)).toEqual([{ type: 'contact', number: 1 }]);
    }
  });

  test('ser ikke lenger enn rekkevidden', () => {
    const world = worldWith([90, radar.range - 0.1], [180, radar.range + 0.1]);
    setRadar(world, true);
    run(world, 2 * ROUND);
    expect(contacts(world)).toHaveLength(1);
  });

  test('kontakter blir stående når radaren slås av, men får ikke nye ekko', () => {
    const world = worldWith([90, 5]);
    setRadar(world, true);
    run(world, ROUND);
    setRadar(world, false);
    const before = contacts(world);
    run(world, ROUND);
    expect(contacts(world)).toEqual(before);
  });

  test('en kontakt beholder nummeret når den blir funnet', () => {
    const world = worldWith([180, 8], [90, 3]);
    setRadar(world, true);
    run(world, ROUND);
    expect(contacts(world).map((c) => c.number)).toEqual([1, 2]);
    world.vessel.position = world.depots[0].position;
    expect(run(world, 1)).toEqual([{ type: 'discovered', number: 2, remaining: 2 }]);
  });
});
