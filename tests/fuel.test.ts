import { expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { distance } from '../src/sim/geometry';
import { fuelShare, rangeAt } from '../src/sim/fuel';
import { orderSpeed } from '../src/sim/vessel';
import { advanceWorld, createWorld, type World, type WorldEvent } from '../src/sim/world';

const { fuel } = CONFIG;

function emptyWorld(): World {
  const world = createWorld(1);
  for (const depot of world.depots) depot.position = { x: 5000, y: 5000 };
  world.stranger.destroyed = true;
  return world;
}

function run(world: World, seconds: number): WorldEvent['type'][] {
  return Array.from({ length: seconds }, () => advanceWorld(world))
    .flat()
    .map((e) => e.type);
}

test('halv fart rekker lengst, og full fart rekker til minst to depoter', () => {
  const world = emptyWorld();
  const [full, half, slow] = [20, 13, 6].map((knots) => rangeAt(world, knots));
  expect(half).toBeGreaterThan(full);
  expect(half).toBeGreaterThan(slow);
  expect(full).toBeGreaterThan(2 * CONFIG.depots.maxStep);
});

test('skipet kommer så langt som rekkevidden sier, med varsel før tanken er tom', () => {
  const world = emptyWorld();
  world.vessel.speed = 13;
  orderSpeed(world.vessel, 13);
  const range = rangeAt(world, 13);
  const events = run(world, 12 * 3600);
  expect(events).toEqual(['lowFuel', 'outOfFuel']);
  expect(world.defeat).toBe('fuel');
  expect(distance({ x: 0, y: 0 }, world.vessel.position)).toBeCloseTo(range, 1);
});

test('et depot fyller tanken, også når det er besøkt før', () => {
  const world = emptyWorld();
  world.depots[0].position = world.vessel.position;
  world.fuel = 0.1 * fuel.capacity;
  expect(run(world, 1)).toContain('discovered');
  expect(fuelShare(world)).toBe(1);
  world.fuel = 0.5 * fuel.capacity;
  expect(run(world, 1)).toEqual(['refueled']);
  expect(run(world, 60)).toEqual([]);
});

test('et vunnet kart tapes ikke på tom tank', () => {
  const world = emptyWorld();
  for (const depot of world.depots) depot.found = true;
  world.fuel = 0.001;
  run(world, 600);
  expect(world.fuel).toBe(0);
  expect(world.defeat).toBeNull();
});
