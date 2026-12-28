import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { pointAlong, turnBetween } from '../src/sim/geometry';
import { cellOf } from '../src/sim/grid';
import { aimSector, heardAt, setRadar, setReach, setSector, type Echo } from '../src/sim/radar';
import { advanceWorld, sights, type World } from '../src/sim/world';
import { quietWorld } from './helpers';

const { radar } = CONFIG;
const ROUND = 360 / radar.degreesPerSecond;

/** En kjent radarstasjon på et fast sted, og ellers ingenting. */
function worldWith(course: number, miles: number, seed = 1): World {
  const world = quietWorld(seed);
  const position = pointAlong(world.vessel.position, course, miles);
  world.stations = [{ id: 1, side: 'enemy', position, beam: 0, found: true, lastSaw: null }];
  placeStranger(world, 0, 900);
  setRadar(world, true);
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

/** Alle ekko som dukker opp i løpet av tiden. */
function collect(world: World, seconds: number): Echo[] {
  const all = new Set<Echo>();
  for (let i = 0; i < seconds; i++) {
    advanceWorld(world);
    for (const echo of world.echoes) all.add(echo);
  }
  return [...all];
}

function near(echoes: Echo[], course: number, miles: number): Echo[] {
  return echoes.filter(
    (e) => Math.abs(turnBetween(e.course, course)) < 4 && Math.abs(e.miles - miles) < 0.4,
  );
}

describe('ekko', () => {
  test('kommer bare fra noe som er der', () => {
    const world = worldWith(0, 900);
    expect(collect(world, 5 * ROUND)).toEqual([]);
  });

  test('kommer én gang per runde der målet er, i alle retninger', () => {
    for (let course = 0; course < 360; course += 7) {
      const world = worldWith(course, 5);
      expect(near(collect(world, 3 * ROUND), course, 5).length).toBeGreaterThanOrEqual(3);
    }
  });

  test('falmer bort etter noen runder', () => {
    const world = worldWith(90, 5);
    collect(world, ROUND);
    expect(world.echoes.length).toBeGreaterThan(0);
    setRadar(world, false);
    collect(world, radar.echoSeconds);
    expect(world.echoes).toEqual([]);
  });

  test('sier ikke hva målet er, og setter ingenting på kartet', () => {
    const world = worldWith(90, 5);
    collect(world, 2 * ROUND);
    expect(sights(world)).toEqual([]);
  });

  test('kommer ikke fra et mål utenfor rekkevidden', () => {
    const world = worldWith(90, 13);
    setReach(world, 12);
    expect(collect(world, 5 * ROUND)).toEqual([]);
  });
});

describe('beskjed om et skip på radaren', () => {
  const contacts = (world: World, seconds: number) =>
    Array.from({ length: seconds }, () => advanceWorld(world)).flat().filter((e) => e.type === 'contact');

  test('kommer én gang så lenge radaren har det, og igjen når det har vært borte en stund', () => {
    const world = worldWith(0, 900);
    expect(contacts(world, 3 * ROUND)).toEqual([]);
    placeStranger(world, 90, 10);
    const cell = cellOf(world.strangers[0].vessel.position);
    expect(contacts(world, radar.contactSeconds + 5 * ROUND)).toEqual([{ type: 'contact', cell }]);
    expect(world.contacts).toEqual([{ time: expect.any(Number), cell }]);
    placeStranger(world, 90, 900);
    expect(contacts(world, radar.contactSeconds + ROUND)).toEqual([]);
    placeStranger(world, 90, 10);
    expect(contacts(world, 2 * ROUND)).toHaveLength(1);
  });

  test('kommer ikke når radaren er av', () => {
    const world = worldWith(0, 900);
    setRadar(world, false);
    placeStranger(world, 90, 10);
    expect(contacts(world, 5 * ROUND)).toEqual([]);
  });
});

describe('rekkevidde', () => {
  test('lenger gjør at radaren høres lenger unna', () => {
    const hears = (reach: number) => {
      const world = worldWith(0, 900);
      placeStranger(world, 90, 30);
      setReach(world, reach);
      collect(world, ROUND + 1);
      return world.strangers[0].hunt !== null;
    };
    expect(hears(radar.range)).toBe(true);
    expect(hears(12)).toBe(false);
    expect(heardAt(radar.range)).toBe(radar.exposureRange);
  });

  test('holder seg innenfor det radaren klarer', () => {
    const world = quietWorld(1);
    setReach(world, 100);
    expect(world.radar.reach).toBe(radar.range);
    setReach(world, 0);
    expect(world.radar.reach).toBe(radar.minRange);
  });
});

describe('sektor', () => {
  test('treffer bare det som er i sektoren, men oftere', () => {
    const inside = worldWith(90, 5);
    aimSector(inside, 100);
    const hits = near(collect(inside, 3 * ROUND), 90, 5).length;
    expect(hits).toBeGreaterThan(9);

    const outside = worldWith(90, 5);
    aimSector(outside, 200);
    expect(near(collect(outside, 3 * ROUND), 90, 5)).toEqual([]);
  });

  test('blir ikke hørt av et skip utenfor sektoren', () => {
    const hears = (sector: number) => {
      const world = worldWith(0, 900);
      placeStranger(world, 90, 30);
      aimSector(world, sector);
      collect(world, 2 * ROUND);
      return world.strangers[0].hunt !== null;
    };
    expect(hears(90)).toBe(true);
    expect(hears(270)).toBe(false);
  });

  test('strålen går rundt igjen når sektoren slås av', () => {
    const world = worldWith(270, 5);
    aimSector(world, 90);
    collect(world, 50);
    setSector(world, false);
    expect(near(collect(world, ROUND + 1), 270, 5).length).toBeGreaterThan(0);
  });
});
