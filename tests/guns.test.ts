import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { pointAlong } from '../src/sim/geometry';
import { setFreeFire } from '../src/sim/guns';
import { advanceWorld, createWorld, type World, type WorldEvent } from '../src/sim/world';

const { guns } = CONFIG;

/** Et fremmed skip som ligger stille i øst, og ingen depoter i nærheten. */
function worldWithStranger(miles: number, seed = 1): World {
  const world = createWorld(seed);
  for (const depot of world.depots) depot.position = { x: 500, y: 500 };
  const { stranger } = world;
  stranger.vessel.position = pointAlong(world.vessel.position, 90, miles);
  stranger.vessel.speed = 0;
  stranger.vessel.maxSpeed = 0;
  stranger.stock = 0;
  stranger.guns.stock = 0;
  return world;
}

function run(world: World, seconds: number): WorldEvent[] {
  return Array.from({ length: seconds }, () => advanceWorld(world)).flat();
}

/** Treff med én salve, i snitt over mange kart. */
function hitsPerSalvo(miles: number): number {
  const count = 200;
  let hits = 0;
  for (let seed = 1; seed <= count; seed++) {
    const world = worldWithStranger(miles, seed);
    world.stranger.hull = 100;
    world.guns.stock = 1;
    run(world, 20);
    hits += 100 - world.stranger.hull;
  }
  return hits / count;
}

describe('kanonene', () => {
  test('skyter selv på et skip innen rekkevidde, og treffer oftere på kort hold', () => {
    const [near, middle, far] = [0.8, 1.5, 2.8].map(hitsPerSalvo);
    expect(near).toBeGreaterThan(middle);
    expect(middle).toBeGreaterThan(far);
    expect(far).toBeGreaterThan(0.2);
  });

  test('skyter ikke utenfor rekkevidden', () => {
    const world = worldWithStranger(guns.range + 0.3);
    run(world, 60);
    expect(world.guns.stock).toBe(guns.startStock);
  });

  test('holder ilden når de får beskjed om det', () => {
    const world = worldWithStranger(1.5);
    setFreeFire(world, false);
    run(world, 60);
    expect(world.guns.stock).toBe(guns.startStock);
    setFreeFire(world, true);
    run(world, 1);
    expect(world.guns.stock).toBe(guns.startStock - 1);
  });

  test('må lades mellom hver salve, og går tomme', () => {
    const world = worldWithStranger(2.8);
    world.stranger.hull = 1000;
    run(world, guns.reloadSeconds);
    expect(world.guns.stock).toBe(guns.startStock - 1);
    run(world, 1);
    expect(world.guns.stock).toBe(guns.startStock - 2);
    run(world, guns.startStock * guns.reloadSeconds);
    expect(world.guns.stock).toBe(0);
  });

  test('ødelegger skipet etter nok treff, og melder hver salve', () => {
    const world = worldWithStranger(1);
    const events = run(world, 300).map((e) => e.type);
    expect(world.stranger.destroyed).toBe(true);
    expect(events).toContain('salvo');
    expect(events.filter((type) => type === 'hit')).toHaveLength(1);
    const { stock } = world.guns;
    run(world, 120);
    expect(world.guns.stock).toBe(stock);
  });

  test('det fremmede skipet skyter tilbake, og skroget tåler ikke alt', () => {
    const world = worldWithStranger(0.9);
    world.guns.stock = 0;
    world.stranger.guns.stock = 8;
    const events: string[] = [];
    let before = world.hull;
    while (!world.defeat && world.time < 400) {
      events.push(...run(world, 1).map((e) => e.type));
      expect(world.hull).toBeLessThanOrEqual(before);
      before = world.hull;
    }
    expect(events).toContain('struck');
    expect(events.filter((type) => type === 'damaged')).toHaveLength(1);
    expect(events.at(-1)).toBe('shotDown');
    expect(world.defeat).toBe('shot');
  });

  test('det fremmede skipet skyter også når spilleren holder ilden, men bare innen rekkevidde', () => {
    const shots = (miles: number) => {
      const world = worldWithStranger(miles);
      setFreeFire(world, false);
      world.stranger.guns.stock = 8;
      run(world, 40);
      return 8 - world.stranger.guns.stock;
    };
    expect(shots(2)).toBe(2);
    expect(shots(guns.range + 0.3)).toBe(0);
  });

  test('et depot gir flere salver', () => {
    const world = worldWithStranger(900);
    world.depots[0].position = world.vessel.position;
    run(world, 1);
    expect(world.guns.stock).toBe(guns.startStock + guns.depotStock);
  });
});
