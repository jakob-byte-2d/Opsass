import { expect, test } from 'vitest';
import { intercept } from '../src/sim/codes';
import { CONFIG } from '../src/sim/config';
import { cellOf } from '../src/sim/grid';
import { radioStrength, tuneRadio } from '../src/sim/radio';
import { advanceWorld, createWorld, type World } from '../src/sim/world';

const { codes, radio } = CONFIG;

function run(world: World, seconds: number): number {
  return Array.from({ length: seconds }, () => advanceWorld(world))
    .flat()
    .filter((e) => e.type === 'intercepted').length;
}

function tuned(seed = 1): World {
  const world = createWorld(seed);
  tuneRadio(world, world.coded.frequency);
  return world;
}

test('sender på en egen frekvens i alle spill', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const world = tuned(seed);
    expect(radioStrength(world)).toBe(1);
    for (const { station } of world.depots) {
      expect(Math.abs(station.frequency - world.coded.frequency)).toBeGreaterThanOrEqual(
        radio.minGap,
      );
    }
  }
});

test('uten nøkkel er meldingen bare kode, og varsles én gang', () => {
  const world = tuned();
  expect(intercept(world)).toBeNull();
  expect(run(world, 3 * codes.patrolSeconds)).toBe(1);
  const message = intercept(world)!;
  expect(message.position).toBeNull();
  expect(message.target).toBeNull();
  expect(message.cipher).toMatch(/^[A-X]\d+ [A-X]\d+$/);
});

test('hver nøkkel gir mer, også fra en melding som alt er fanget opp', () => {
  const world = tuned();
  run(world, codes.patrolSeconds);
  world.depots[0].position = world.vessel.position;
  run(world, 1);
  expect(intercept(world)!.position).toEqual(world.coded.last!.position);
  expect(intercept(world)!.target).toBeNull();
  world.depots[1].position = world.vessel.position;
  run(world, 1);
  expect(intercept(world)!.target).toEqual(world.coded.last!.target);
  expect(run(world, 3 * codes.patrolSeconds)).toBe(3);
});

test('meldingen sier hvor skipet var da den ble sendt', () => {
  const world = tuned();
  world.coded.keys = codes.keys;
  while (run(world, 1) === 0);
  expect(intercept(world)!.position).toEqual(cellOf(world.stranger.vessel.position));
  expect(intercept(world)!.target).toEqual(cellOf(world.stranger.target));
});

test('samme rute gir samme kode hele spillet, så den kan knekkes', () => {
  const world = tuned();
  const { vessel, target } = world.stranger;
  const spot = vessel.position;
  const heard = () => {
    vessel.position = spot;
    vessel.maxSpeed = 0;
    vessel.speed = 0;
    world.stranger.target = target;
    run(world, codes.patrolSeconds);
    return intercept(world)!.cipher.split(' ')[0];
  };
  expect(heard()).toBe(heard());
});

test('et ødelagt skip slutter å sende', () => {
  const world = tuned();
  run(world, codes.patrolSeconds);
  world.stranger.destroyed = true;
  expect(radioStrength(world)).toBe(0);
  expect(intercept(world)).toBeNull();
});
