import { expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { pointAlong } from '../src/sim/geometry';
import { setJammer } from '../src/sim/jammer';
import { setRadar } from '../src/sim/radar';
import { knownThreats } from '../src/sim/threats';
import { orderSpeed } from '../src/sim/vessel';
import {
  advanceWorld,
  createWorld,
  type World,
  type WorldEvent,
} from '../src/sim/world';

const { jammer, threats } = CONFIG;

function run(world: World, seconds: number): WorldEvent['type'][] {
  return Array.from({ length: seconds }, () => advanceWorld(world))
    .flat()
    .map((e) => e.type)
    .filter((type) => type !== 'heat' && type !== 'signal');
}

function worldWithStranger(miles: number, seed = 1): World {
  const world = createWorld(seed);
  for (const depot of world.depots) depot.position = { x: 5000, y: 5000 };
  const { stranger } = world;
  stranger.vessel.position = pointAlong(world.vessel.position, 90, miles);
  stranger.vessel.speed = 0;
  stranger.vessel.maxSpeed = 0;
  stranger.radar.on = false;
  stranger.radarSwitch = Infinity;
  return world;
}

test('ladingen tar slutt, og kommer tilbake når jammeren er av', () => {
  const world = worldWithStranger(900);
  setJammer(world, true);
  expect(run(world, jammer.runSeconds + 1)).toEqual(['jammerEmpty']);
  expect(world.jammer.on).toBe(false);
  setJammer(world, true);
  expect(world.jammer.on).toBe(false);
  run(world, jammer.chargeSeconds);
  expect(world.jammer.charge).toBe(1);
});

test('avslører skipet lenger unna enn radaren gjør', () => {
  const miles = (CONFIG.radar.exposureRange + jammer.exposureRange) / 2;
  const withRadar = worldWithStranger(miles);
  setRadar(withRadar, true);
  run(withRadar, 300);
  expect(withRadar.stranger.hunt).toBeNull();
  const withJammer = worldWithStranger(miles);
  setJammer(withJammer, true);
  run(withJammer, 300);
  expect(withJammer.stranger.hunt?.clue).toBe('jammer');
});

test('blinder den fremmede radaren, så den bare får en peiling', () => {
  const clue = (jam: boolean) => {
    const world = worldWithStranger(4.5);
    world.stranger.radar.on = true;
    setJammer(world, jam);
    run(world, 240);
    return world.stranger.hunt?.clue;
  };
  expect(clue(false)).toBe('seen');
  expect(clue(true)).toBe('jammer');
});

test('blinder også egen radar', () => {
  const world = worldWithStranger(6);
  setRadar(world, true);
  setJammer(world, true);
  run(world, 240);
  const steady = () => world.echoes.filter((e) => e.course > 85 && e.course < 95 && Math.abs(e.miles - 6) < 0.4);
  expect(steady().length).toBeLessThan(2);
  expect(world.echoes.length).toBeGreaterThan(100);
  setJammer(world, false);
  run(world, 360);
  expect(steady()).toHaveLength(3);
});

/** Et missil fra øst mot et skip som flyr nordover, eller ligger stille. */
function isHit(jam: boolean, move: boolean): boolean {
  const world = worldWithStranger(900);
  if (move) {
    world.vessel.speed = 20;
    orderSpeed(world.vessel, 20);
  }
  world.threats.push({
    position: pointAlong(world.vessel.position, 90, 8),
    course: 270,
    seekFrom: 4,
    travelled: 0,
    phase: 'cruising',
    fooledBy: null,
    ignores: [],
    echoed: false,
    noticed: false,
    lastHeat: null,
  });
  setJammer(world, jam);
  run(world, Math.ceil((14 / threats.speed) * 3600));
  expect(knownThreats(world)).toEqual([]);
  return world.damaged;
}

test('missiler mister skipet når det flyr på tvers, men ikke når det ligger stille', () => {
  expect(isHit(false, true)).toBe(true);
  expect(isHit(true, true)).toBe(false);
  expect(isHit(true, false)).toBe(true);
});
