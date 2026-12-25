import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { bearingTo, distance, pointAlong, turnBetween } from '../src/sim/geometry';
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
  const world = createWorld(1);
  world.depots.forEach((depot, i) => {
    const [course, miles] = places[i] ?? [180, 500];
    depot.position = pointAlong({ x: 0, y: 0 }, course, miles);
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
    expect(contacts(world)).toMatchObject([{ number: 1, kind: 'depot', lastEcho: null }]);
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
    expect(contacts(world)[0].kind).toBe('unknown');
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

  test('avslører ikke skipet som kontakt', () => {
    const world = worldWith();
    placeStranger(world, 90, 20, true);
    run(world, 3 * ROUND);
    expect(contacts(world)).toEqual([]);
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

  test('starter utenfor hørevidde av radaren og på et lovlig sted', () => {
    for (const seed of SEEDS) {
      const world = createWorld(seed);
      const miles = distance(world.vessel.position, world.stranger.vessel.position);
      expect(miles).toBeGreaterThanOrEqual(depots.minStep + CONFIG.stranger.startBeyond - 1e-9);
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
    setRadar(world, true);
    run(world, ROUND + 1);
    expect(world.stranger.hunt).not.toBeNull();
    setRadar(world, false);
    run(world, memorySeconds + 1);
    expect(world.stranger.hunt).toBeNull();
  });

  test('er en ukjent kontakt på radaren til det kommer på synsavstand', () => {
    const world = worldWith();
    placeStranger(world, 90, 8, false);
    setRadar(world, true);
    run(world, ROUND + 1);
    expect(contacts(world)).toMatchObject([{ number: 1, kind: 'unknown' }]);
    placeStranger(world, 90, sightRange - 0.2, false);
    expect(run(world, 1)).toContainEqual({ type: 'sighted', number: 1 });
    expect(contacts(world)[0].kind).toBe('vessel');
  });

  test('kontakten blir stående der den sist ble sett', () => {
    const world = worldWith();
    placeStranger(world, 90, 8, false);
    setRadar(world, true);
    run(world, ROUND + 1);
    const { position } = contacts(world)[0];
    setRadar(world, false);
    placeStranger(world, 200, 20, false);
    run(world, 100);
    expect(contacts(world)[0].position).toEqual(position);
  });

  test('tar igjen et skip som ligger stille med radaren på, og da stopper spillet', () => {
    const world = worldWith();
    placeStranger(world, 90, 12, false);
    world.stranger.stock = 0;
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

  test('kan ikke ta spilleren etter at alle depotene er funnet', () => {
    const world = worldWith();
    world.depots.forEach((d) => (d.found = true));
    placeStranger(world, 90, 0.3, false);
    run(world, 60);
    expect(world.defeat).toBeNull();
  });
});

test('samme frø og samme ordrer gir samme spill', () => {
  const play = () => {
    const world = createWorld(12);
    setRadar(world, true);
    orderSpeed(world.vessel, 13);
    run(world, 3600);
    return world;
  };
  expect(play()).toEqual(play());
});
