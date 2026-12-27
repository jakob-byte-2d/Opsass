import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { normalizeCourse, pointAlong, turnBetween } from '../src/sim/geometry';
import {
  advanceSecond,
  createVessel,
  orderCourse,
  orderSpeed,
  predictTrack,
  type Vessel,
} from '../src/sim/vessel';

function run(vessel: Vessel, seconds: number): void {
  for (let i = 0; i < seconds; i++) advanceSecond(vessel);
}

/** Et skip som alt går rett fram i ønsket fart. */
function sailing(knots: number, course = 0): Vessel {
  return {
    ...createVessel(),
    heading: course,
    orderedCourse: course,
    speed: knots,
    orderedSpeed: knots,
  };
}

describe('geometri', () => {
  test('kurs er 0 mot nord og øker med klokka', () => {
    const o = { x: 0, y: 0 };
    expect(pointAlong(o, 0, 2).y).toBeCloseTo(-2);
    expect(pointAlong(o, 90, 2).x).toBeCloseTo(2);
    expect(pointAlong(o, 180, 2).y).toBeCloseTo(2);
    expect(pointAlong(o, 270, 2).x).toBeCloseTo(-2);
  });

  test('sving går korteste vei, også forbi nord', () => {
    expect(turnBetween(350, 10)).toBe(20);
    expect(turnBetween(10, 350)).toBe(-20);
    expect(turnBetween(90, 45)).toBe(-45);
    expect(normalizeCourse(-1)).toBe(359);
  });
});

describe('fart', () => {
  test('skipet ligger stille til det får en fart', () => {
    const vessel = createVessel();
    run(vessel, 100);
    expect(vessel.position).toEqual({ x: 0, y: 0 });
  });

  test('farten bygger seg opp gradvis og treffer ordren nøyaktig', () => {
    const vessel = createVessel();
    orderSpeed(vessel, 50);
    run(vessel, 30);
    expect(vessel.speed).toBeGreaterThan(0);
    expect(vessel.speed).toBeLessThan(50);
    run(vessel, 200);
    expect(vessel.speed).toBe(50);
  });

  test('20 knop gir 20 nautiske mil på en time', () => {
    const vessel = sailing(20);
    run(vessel, 3600);
    expect(vessel.position.y).toBeCloseTo(-20);
  });

  test('skipet glir videre etter stopp før det ligger stille', () => {
    const vessel = sailing(CONFIG.fullSpeed);
    orderSpeed(vessel, 0);
    run(vessel, 300);
    expect(vessel.speed).toBe(0);
    expect(vessel.position.y).toBeLessThan(-0.2);
  });

  test('ordren holdes mellom stopp og full fart', () => {
    const vessel = createVessel();
    orderSpeed(vessel, 99);
    expect(vessel.orderedSpeed).toBe(CONFIG.fullSpeed);
    orderSpeed(vessel, -5);
    expect(vessel.orderedSpeed).toBe(0);
  });
});

describe('kurs', () => {
  test('skipet svinger gradvis og legger seg på kursen uten å skjene forbi', () => {
    for (const { knots } of CONFIG.speeds.filter((s) => s.knots > 0)) {
      const vessel = sailing(knots);
      orderCourse(vessel, 90);
      run(vessel, 10);
      expect(vessel.heading).toBeGreaterThan(0);
      expect(vessel.heading).toBeLessThan(20);
      let highest = 0;
      for (let i = 0; i < 900; i++) {
        advanceSecond(vessel);
        highest = Math.max(highest, vessel.heading);
      }
      expect(highest).toBeLessThan(90.1);
      expect(vessel.heading).toBeCloseTo(90);
    }
  });

  test('skipet svinger om babord når det er kortest', () => {
    const vessel = sailing(20, 10);
    orderCourse(vessel, 300);
    run(vessel, 30);
    expect(turnBetween(10, vessel.heading)).toBeLessThan(0);
  });

  test('uten fart svinger ikke skipet', () => {
    const vessel = createVessel();
    orderCourse(vessel, 90);
    run(vessel, 300);
    expect(vessel.heading).toBe(0);
  });

  test('kursen er hele grader fra 0 til 359', () => {
    const vessel = createVessel();
    orderCourse(vessel, 359.7);
    expect(vessel.orderedCourse).toBe(0);
    orderCourse(vessel, -1);
    expect(vessel.orderedCourse).toBe(359);
  });
});

test('kursstripa viser den veien skipet faktisk går', () => {
  const vessel = sailing(50);
  orderCourse(vessel, 140);
  orderSpeed(vessel, CONFIG.fullSpeed);
  const track = predictTrack(vessel, 600, 60);
  expect(track).toHaveLength(11);
  expect(vessel.position).toEqual({ x: 0, y: 0 });
  run(vessel, 600);
  expect(vessel.position).toEqual(track[10]);
});
