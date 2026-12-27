import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { distance, pointAlong } from '../src/sim/geometry';
import { dropDecoy, knownThreats, type Threat } from '../src/sim/threats';
import { orderSpeed } from '../src/sim/vessel';
import { advanceWorld, type World, type WorldEvent } from '../src/sim/world';
import { equippedWorld } from './helpers';
import { setRadar, setReach } from '../src/sim/radar';

const { threats } = CONFIG;

function run(world: World, seconds: number): WorldEvent['type'][] {
  return Array.from({ length: seconds }, () => advanceWorld(world))
    .flat()
    .map((e) => e.type)
    // Radioen og infrarødt er ikke det som testes her.
    .filter((type) => type !== 'heat' && type !== 'message');
}

function emptyWorld(seed = 1): World {
  const world = equippedWorld(seed);
  for (const depot of world.depots) depot.position = { x: 500, y: 500 };
  placeStranger(world, 90, 900);
  return world;
}

function placeStranger(world: World, course: number, miles: number): void {
  const [stranger] = world.strangers;
  stranger.vessel.position = pointAlong(world.vessel.position, course, miles);
  stranger.vessel.speed = 0;
  stranger.vessel.maxSpeed = 0;
  stranger.radar.on = false;
  stranger.radarSwitch = Infinity;
}

/** Et missil fra øst som begynner å søke etter `seekFrom`. */
function addThreat(world: World, miles: number, seekFrom: number): Threat {
  const threat: Threat = {
    position: pointAlong(world.vessel.position, 90, miles),
    course: 270,
    seekFrom,
    travelled: 0,
    firedBy: 0,
    phase: 'cruising',
    fooledBy: null,
    ignores: [],
    echoed: false,
    warned: null,
    lastHeat: null,
  };
  world.threats.push(threat);
  return threat;
}

/** Skipet flyr nordover i full fart. */
function sail(world: World): void {
  world.vessel.speed = 20;
  orderSpeed(world.vessel, 20);
}

const untilSeconds = (miles: number) => Math.ceil((miles / threats.speed) * 3600);

describe('det fremmede skipet skyter', () => {
  test('etter å ha hørt radaren en stund, men ikke etter et kort søk', () => {
    const long = emptyWorld();
    placeStranger(long, 90, 15);
    setRadar(long, true);
    run(long, threats.aimSeconds - 60);
    expect(long.strangers[0].stock).toBe(threats.stock);
    run(long, 360);
    expect(long.strangers[0].stock).toBe(threats.stock - 1);

    const short = emptyWorld();
    placeStranger(short, 90, 15);
    setRadar(short, true);
    run(short, 200);
    setRadar(short, false);
    run(short, 3600);
    expect(short.strangers[0].stock).toBe(threats.stock);
  });

  test('ikke oftere enn det rekker å lade, og ikke flere enn det har', () => {
    const world = emptyWorld();
    world.strangers[0].stock = 2;
    // For langt unna til å treffe, men nær nok til å høre.
    placeStranger(world, 90, 23.5);
    setReach(world, CONFIG.radar.range);
    setRadar(world, true);
    run(world, threats.aimSeconds + 130);
    expect(world.strangers[0].stock).toBe(1);
    run(world, threats.reloadSeconds - 200);
    expect(world.strangers[0].stock).toBe(1);
    run(world, 3 * threats.reloadSeconds + 600);
    expect(world.strangers[0].stock).toBe(0);
  });
});

describe('missil på vei', () => {
  test('treffer et skip som ligger stille, skader det først og skyter det så ned', () => {
    const world = emptyWorld();
    addThreat(world, 6, 2);
    expect(run(world, untilSeconds(7))).toEqual(['incoming', 'damaged']);
    expect(world.damaged).toBe(true);
    orderSpeed(world.vessel, 20);
    expect(world.vessel.orderedSpeed).toBe(threats.damagedSpeed);

    orderSpeed(world.vessel, 0);
    world.vessel.speed = 0;
    addThreat(world, 6, 2);
    expect(run(world, untilSeconds(7)).at(-1)).toBe('shotDown');
    expect(world.defeat).toBe('shot');
  });

  test('varsles når søkeren høres, med bare retning til det er synlig', () => {
    const world = emptyWorld();
    addThreat(world, 8, 2);
    run(world, untilSeconds(1.5));
    expect(knownThreats(world)).toEqual([]);
    expect(run(world, untilSeconds(1))).toEqual(['incoming']);
    const [threat] = knownThreats(world);
    expect(threat.position).toBeNull();
    expect(threat.heard).toBeCloseTo(90, 0);
    run(world, untilSeconds(4));
    expect(knownThreats(world)[0].position).not.toBeNull();
  });

  test('radaren ser det før det begynner å søke', () => {
    const world = emptyWorld();
    setRadar(world, true);
    addThreat(world, 9, 9);
    expect(run(world, 125)).toEqual(['incoming']);
    expect(knownThreats(world)).toEqual([{ heard: null, position: null, course: expect.closeTo(90, 0) }]);
  });

  test('faller ned når skipet er utenfor søket', () => {
    const world = emptyWorld();
    addThreat(world, 20, 2);
    const flight = threats.seekLength + threats.lockedLength + 3;
    expect(run(world, untilSeconds(flight))).toEqual(['incoming', 'evaded']);
    expect(world.threats).toEqual([]);
    expect(world.damaged).toBe(false);
  });

  test('et depot reparerer skipet', () => {
    const world = emptyWorld();
    addThreat(world, 3, 0);
    run(world, untilSeconds(4));
    expect(world.damaged).toBe(true);
    world.depots[0].position = world.vessel.position;
    expect(run(world, 1)).toContain('docked');
    expect(world.damaged).toBe(false);
    orderSpeed(world.vessel, 20);
    expect(world.vessel.orderedSpeed).toBe(20);
  });
});

describe('narremål', () => {
  /** Andelen spill der skipet slipper unna når narremålet slippes med missilet på en avstand. */
  function escapes(miles: number, move: boolean): number {
    const seeds = Array.from({ length: 100 }, (_, i) => i + 1);
    const safe = seeds.filter((seed) => {
      const world = emptyWorld(seed);
      if (move) sail(world);
      addThreat(world, miles, 0);
      dropDecoy(world);
      run(world, untilSeconds(miles + 3));
      return !world.damaged;
    });
    return safe.length / seeds.length;
  }

  test('lurer de fleste missiler når skipet flyr vekk i tide', () => {
    const rate = escapes(3.5, true);
    expect(rate).toBeGreaterThan(threats.decoyChance - 0.12);
    expect(rate).toBeLessThan(threats.decoyChance + 0.12);
  });

  test('hjelper ikke når skipet blir liggende ved siden av', () => {
    expect(escapes(3.5, false)).toBe(0);
  });

  test('hjelper ikke når det slippes for sent', () => {
    expect(escapes(0.8, true)).toBe(0);
  });

  test('tar slutt og brenner ut', () => {
    const world = emptyWorld();
    for (let i = 0; i < threats.decoys + 2; i++) dropDecoy(world);
    expect(world.decoys.stock).toBe(0);
    expect(world.decoys.burning).toHaveLength(threats.decoys);
    run(world, threats.decoySeconds + 1);
    expect(world.decoys.burning).toEqual([]);
  });

  test('blir hengende der det ble sluppet', () => {
    const world = emptyWorld();
    sail(world);
    dropDecoy(world);
    run(world, 120);
    expect(distance(world.decoys.burning[0].position, world.vessel.position)).toBeGreaterThan(0.5);
  });
});
