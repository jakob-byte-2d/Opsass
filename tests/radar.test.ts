import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { pointAlong, turnBetween } from '../src/sim/geometry';
import { aimSector, radarReach, setGain, setRadar, setSector, type Echo } from '../src/sim/radar';
import { advanceWorld, createWorld, sights, type World } from '../src/sim/world';

const { radar } = CONFIG;
const ROUND = 360 / radar.degreesPerSecond;

/** Ett depot på et fast sted, og ellers ingenting. */
function worldWith(course: number, miles: number, seed = 1): World {
  const world = createWorld(seed);
  world.depots.forEach((depot, i) => {
    depot.position = pointAlong(world.vessel.position, course, i === 0 ? miles : 900);
  });
  placeStranger(world, 0, 900);
  setRadar(world, true);
  return world;
}

function placeStranger(world: World, course: number, miles: number): void {
  const { stranger } = world;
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
  test('kommer én gang per runde der målet er, i alle retninger', () => {
    for (let course = 0; course < 360; course += 7) {
      const world = worldWith(course, 5);
      setGain(world, 0.3);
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
    const world = worldWith(90, radarReach(0.2) + 0.5);
    setGain(world, 0.2);
    expect(near(collect(world, 5 * ROUND), 90, radarReach(0.2) + 0.5)).toEqual([]);
  });
});

describe('forsterkning', () => {
  test('mer gir lengre rekkevidde, men også mer støy', () => {
    const noise = (gain: number) => {
      const world = worldWith(0, 900);
      setGain(world, gain);
      return collect(world, 10 * ROUND).length / 10;
    };
    expect(radarReach(1)).toBe(radar.range);
    expect(radarReach(0)).toBe(radar.minRange);
    expect(noise(0)).toBe(0);
    expect(noise(0.5)).toBeLessThan(6);
    expect(noise(1)).toBeGreaterThan(radar.noise * 0.7);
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
      placeStranger(world, 90, 15);
      aimSector(world, sector);
      collect(world, 2 * ROUND);
      return world.stranger.hunt !== null;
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
