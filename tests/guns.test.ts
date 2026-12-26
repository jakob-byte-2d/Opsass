import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { pointAlong } from '../src/sim/geometry';
import { aimGuns, canFire, fireGuns } from '../src/sim/guns';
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
  return world;
}

function run(world: World, seconds: number): WorldEvent[] {
  return Array.from({ length: seconds }, () => advanceWorld(world)).flat();
}

/** Treff per salve med samme sikte, i snitt over mange kart. */
function hitsPerSalvo(miles: number, course: number): number {
  const count = 200;
  let hits = 0;
  for (let seed = 1; seed <= count; seed++) {
    const world = worldWithStranger(miles, seed);
    world.stranger.hull = 100;
    aimGuns(world, course);
    fireGuns(world);
    run(world, 20);
    hits += 100 - world.stranger.hull;
  }
  return hits / count;
}

describe('kanonene', () => {
  test('treffer oftere på kort hold, og bare der de peker', () => {
    const [near, middle, far] = [0.8, 1.5, 2.8].map((miles) => hitsPerSalvo(miles, 90));
    expect(near).toBeGreaterThan(middle);
    expect(middle).toBeGreaterThan(far);
    expect(far).toBeGreaterThan(0.5);
    expect(hitsPerSalvo(1.5, 110)).toBeLessThan(0.1);
  });

  test('når ikke lenger enn rekkevidden', () => {
    expect(hitsPerSalvo(guns.range + 0.3, 90)).toBe(0);
  });

  test('må lades mellom hver salve, og går tomme', () => {
    const world = worldWithStranger(900);
    fireGuns(world);
    fireGuns(world);
    expect(world.guns.stock).toBe(guns.startStock - 1);
    run(world, guns.reloadSeconds - 1);
    expect(canFire(world)).toBe(false);
    run(world, 1);
    expect(canFire(world)).toBe(true);
    world.guns.stock = 0;
    expect(canFire(world)).toBe(false);
  });

  test('ødelegger skipet etter nok treff, og melder hver salve', () => {
    const world = worldWithStranger(1);
    aimGuns(world, 90);
    const events: WorldEvent[] = [];
    for (let i = 0; i < 10 && !world.stranger.destroyed; i++) {
      fireGuns(world);
      events.push(...run(world, guns.reloadSeconds));
    }
    expect(world.stranger.destroyed).toBe(true);
    expect(events.map((e) => e.type)).toContain('salvo');
    expect(events.filter((e) => e.type === 'hit')).toHaveLength(1);
  });

  test('et depot gir flere salver', () => {
    const world = worldWithStranger(900);
    world.depots[0].position = world.vessel.position;
    run(world, 1);
    expect(world.guns.stock).toBe(guns.startStock + guns.depotStock);
  });
});
