import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { bearingTo, distance, pointAlong, turnBetween } from '../src/sim/geometry';
import { orderCourse, orderSpeed } from '../src/sim/vessel';
import {
  advanceWorld,
  createWorld,
  hasArrived,
  isOver,
  sights,
  type World,
  type WorldEvent,
} from '../src/sim/world';
import { cellOf } from '../src/sim/grid';
import { FIRST_UPGRADE, LATER_UPGRADES, type Upgrade } from '../src/sim/upgrades';
import { heatSources } from '../src/sim/infrared';
import { equippedWorld } from './helpers';
import { setFreeFire } from '../src/sim/guns';
import { setRadar, setReach } from '../src/sim/radar';

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const { depots, radar } = CONFIG;
const ROUND = 360 / radar.degreesPerSecond;

function run(world: World, seconds: number): WorldEvent[] {
  return withoutSensors(Array.from({ length: seconds }, () => advanceWorld(world)).flat());
}

/** Legger det fremmede skipet stille et sted, med eller uten radar. */
function placeStranger(world: World, course: number, miles: number, radarOn: boolean): void {
  const { stranger } = world;
  stranger.vessel.position = pointAlong(world.vessel.position, course, miles);
  stranger.vessel.speed = 0;
  stranger.target = pointAlong(stranger.vessel.position, course, 50);
  stranger.radar.on = radarOn;
  stranger.radarSwitch = Infinity;
}

/** Hendelsene fra radar, lytting og syn. Radio og infrarødt har egne tester. */
function withoutSensors(events: WorldEvent[]): WorldEvent[] {
  return events.filter((e) => e.type !== 'heat' && e.type !== 'message');
}

/** En verden der depotene ligger på faste steder rundt skipet, og ingen andre er i nærheten. */
function worldWith(...places: [course: number, miles: number][]): World {
  const world = equippedWorld(1);
  world.depots.forEach((depot, i) => {
    const [course, miles] = places[i] ?? [180, 500];
    depot.position = pointAlong(world.vessel.position, course, miles);
  });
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
    expect(createWorld(5).depots).not.toEqual(createWorld(6).depots);
  });

  test('begynner nederst med bare radio, og med hvert system på ett depot', () => {
    for (const seed of SEEDS) {
      const world = createWorld(seed);
      expect(cellOf(world.vessel.position).row).toBe(22);
      expect(world.upgrades).toEqual([]);
      expect([world.launcher.stock, world.guns.stock, world.hangar.ready]).toEqual([0, 0, 0]);
      expect(world.depots[0].upgrade).toBe(FIRST_UPGRADE);
      expect(world.depots.slice(1).map((d) => d.upgrade).sort()).toEqual([...LATER_UPGRADES].sort());
    }
  });

  test('depotene ligger på kartet, spredt og sør for målet', () => {
    const edge = (CONFIG.grid.cells * CONFIG.grid.cellSize) / 2;
    for (const seed of SEEDS) {
      const world = createWorld(seed);
      const places = world.depots.map((d) => d.position);
      expect(distance(world.vessel.position, places[0])).toBeLessThanOrEqual(depots.firstMax + 1e-9);
      places.forEach((place, i) => {
        expect(Math.abs(place.x)).toBeLessThan(edge);
        expect(cellOf(place).row).toBeGreaterThanOrEqual(CONFIG.journey.goalRows);
        for (const other of places.slice(0, i)) expect(distance(place, other)).toBeGreaterThan(10);
      });
    }
  });

  test('er vunnet når skipet når den øverste raden, også uten å besøke depotene', () => {
    const world = worldWith();
    world.vessel.position = { x: 5, y: -54.9 };
    world.vessel.speed = 20;
    orderSpeed(world.vessel, 20);
    expect(isOver(world)).toBe(false);
    run(world, 60);
    expect(hasArrived(world)).toBe(true);
    expect(world.defeat).toBeNull();
    const { time } = world;
    run(world, 10);
    expect(world.time).toBe(time);
  });
});

describe('oppgraderinger', () => {
  /** Skipet ved et depot som gir én oppgradering, og ingenting annet i nærheten. */
  function visit(world: World, upgrade: Upgrade): WorldEvent[] {
    world.depots.forEach((d) => {
      d.position = d.upgrade === upgrade ? world.vessel.position : { x: 500, y: 500 };
    });
    placeStranger(world, 0, 900, false);
    return run(world, 1);
  }

  test('hvert depot gir sitt system, én gang', () => {
    for (const upgrade of [FIRST_UPGRADE, ...LATER_UPGRADES]) {
      const world = createWorld(1);
      expect(visit(world, upgrade)).toEqual([{ type: 'docked', upgrade, repaired: false }]);
      expect(world.upgrades).toEqual([upgrade]);
      expect(run(world, 60)).toEqual([]);
    }
  });

  test('det første gir nøkkelen til koden', () => {
    const world = createWorld(1);
    expect(world.coded.hasKey).toBe(false);
    visit(world, FIRST_UPGRADE);
    expect(world.coded.hasKey).toBe(true);
  });

  test('våpnene kommer med ammunisjon, og senere depoter fyller på', () => {
    const world = createWorld(1);
    visit(world, 'missile');
    expect(world.launcher.stock).toBe(CONFIG.missiles.startStock);
    visit(world, 'guns');
    expect(world.launcher.stock).toBe(CONFIG.missiles.startStock + CONFIG.missiles.depotStock);
    expect(world.guns.stock).toBe(CONFIG.guns.startStock);
    visit(world, 'drone');
    expect(world.guns.stock).toBe(CONFIG.guns.startStock + CONFIG.guns.depotStock);
    expect(world.hangar.ready).toBe(CONFIG.drones.count);
  });

  test('sterkere skrog tåler mer og gir flere narremål', () => {
    const world = createWorld(1);
    visit(world, 'hull');
    expect([world.hull, world.maxHull]).toEqual([CONFIG.hull.reinforced, CONFIG.hull.reinforced]);
    expect(world.decoys.stock).toBe(CONFIG.threats.decoys + CONFIG.hull.decoys);
  });

  test('radar, lytting og infrarødt virker ikke før de er om bord', () => {
    const world = createWorld(1);
    world.stations = [];
    placeStranger(world, 0, 6, true);
    setRadar(world, true);
    run(world, ROUND + 1);
    expect(world.radar.on).toBe(false);
    expect(world.echoes).toEqual([]);
    expect(world.bearings).toEqual([]);
    expect(heatSources(world)).toEqual([]);
  });
});

describe('lytting', () => {
  const { exposureRange } = CONFIG.radar;
  const { errorMax, logSeconds, keepSeconds } = CONFIG.listening;

  test('gir retning til en fremmed radar, med begrenset feil', () => {
    for (const course of [0, 90, 200, 359]) {
      const world = worldWith();
      placeStranger(world, course, 20, true);
      const events = run(world, ROUND + 1);
      expect(events).toHaveLength(1);
      expect(events[0].type).toBe('signal');
      const error = turnBetween(course, world.bearings[0].course);
      expect(Math.abs(error)).toBeLessThanOrEqual(errorMax + 0.5);
    }
  });

  test('hører ikke en radar som er av eller for langt unna', () => {
    const silent = worldWith();
    placeStranger(silent, 90, 10, false);
    run(silent, 2 * ROUND);
    expect(silent.bearings).toEqual([]);

    const far = worldWith();
    placeStranger(far, 90, exposureRange + 2, true);
    run(far, 2 * ROUND);
    expect(far.bearings).toEqual([]);
  });

  test('viser ikke skipet på kartet', () => {
    const world = worldWith();
    placeStranger(world, 90, 20, true);
    run(world, 3 * ROUND);
    expect(sights(world)).toEqual([]);
  });

  test('den nyeste linja oppdateres, og eldre linjer blir stående med avstand i tid', () => {
    const world = worldWith();
    // Skipet følger det fremmede på avstand, så det aldri blir sett.
    for (let i = 0; i < 3600; i++) {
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
      const world = equippedWorld(seed);
      const miles = distance(world.vessel.position, world.stranger.vessel.position);
      expect(miles).toBeGreaterThanOrEqual(40);
    }
  });

  test('jakter når det hører spillerens radar, og flyr mot den', () => {
    const world = worldWith();
    placeStranger(world, 90, 15, false);
    run(world, ROUND);
    expect(world.stranger.hunt).toBeNull();
    setRadar(world, true);
    run(world, ROUND + 1);
    expect(world.stranger.hunt?.clue).toBe('heard');
    const before = distance(world.vessel.position, world.stranger.vessel.position);
    run(world, 900);
    expect(world.stranger.vessel.speed).toBe(huntSpeed);
    expect(distance(world.vessel.position, world.stranger.vessel.position)).toBeLessThan(before - 1);
  });

  test('ser spilleren med egen radar bare på kort hold', () => {
    const near = worldWith();
    placeStranger(near, 90, radarRange - 0.3, true);
    run(near, ROUND + 1);
    expect(near.stranger.hunt?.clue).toBe('seen');

    const far = worldWith();
    placeStranger(far, 90, radarRange + 1, true);
    run(far, ROUND + 1);
    expect(far.stranger.hunt).toBeNull();
  });

  test('gir opp når det ikke får nye spor', () => {
    const world = worldWith();
    placeStranger(world, 90, 20, false);
    setReach(world, radar.range);
    setRadar(world, true);
    run(world, ROUND + 1);
    expect(world.stranger.hunt).not.toBeNull();
    setRadar(world, false);
    run(world, memorySeconds + 1);
    expect(world.stranger.hunt).toBeNull();
  });

  test('vises på kartet bare mens det er på synsavstand', () => {
    const world = worldWith();
    placeStranger(world, 90, 8, false);
    setRadar(world, true);
    run(world, ROUND + 1);
    expect(sights(world)).toEqual([]);
    placeStranger(world, 90, sightRange - 0.2, false);
    expect(run(world, 1)).toContainEqual({ type: 'sighted' });
    expect(sights(world)).toMatchObject([{ kind: 'vessel' }]);
    placeStranger(world, 200, 20, false);
    expect(sights(world)).toEqual([]);
  });

  test('tar igjen et skip som ligger stille med radaren på, og da stopper spillet', () => {
    const world = worldWith();
    placeStranger(world, 90, 12, false);
    world.stranger.stock = 0;
    world.stranger.guns.stock = 0;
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
    const world = worldWith();
    placeStranger(world, 90, 4, true);
    orderCourse(world.vessel, 270);
    world.vessel.heading = 270;
    orderSpeed(world.vessel, 20);
    run(world, 2 * 3600);
    expect(world.defeat).toBeNull();
    expect(distance(world.vessel.position, world.stranger.vessel.position)).toBeGreaterThan(10);
  });

  test('kan ikke ta spilleren etter at målet er nådd', () => {
    const world = worldWith();
    world.vessel.position = { x: 0, y: -56 };
    placeStranger(world, 90, 0.3, false);
    run(world, 60);
    expect(world.defeat).toBeNull();
  });
});

test('samme frø og samme ordrer gir samme spill', () => {
  const play = () => {
    const world = equippedWorld(12);
    setRadar(world, true);
    orderSpeed(world.vessel, 13);
    run(world, 3600);
    return world;
  };
  expect(play()).toEqual(play());
});
