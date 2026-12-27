import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { distance, pointAlong } from '../src/sim/geometry';
import { heatSources } from '../src/sim/infrared';
import {
  aimMissile,
  canLaunch,
  launchMissile,
  setSeekDistance,
} from '../src/sim/missiles';
import { advanceWorld, sights, type World, type WorldEvent } from '../src/sim/world';
import { equippedWorld } from './helpers';
import { setRadar } from '../src/sim/radar';

const { missiles } = CONFIG;
/** Lenge nok til at ethvert missil har truffet eller falt. */
const FLIGHT = Math.ceil(
  ((missiles.maxSeekFrom + missiles.seekLength + missiles.lockedLength) / missiles.speed) * 3600,
);

function run(world: World, seconds: number): WorldEvent['type'][] {
  return Array.from({ length: seconds }, () => advanceWorld(world))
    .flat()
    .map((e) => e.type)
    // Skipet som jakter, slår på radaren, og det blir hørt.
    .filter((type) => !['signal', 'message', 'intercepted'].includes(type));
}

/** Det fremmede skipet flyr bort fra spilleren uten radar, og depotene er langt unna. */
function range(course: number, miles: number): World {
  const world = equippedWorld(1);
  for (const depot of world.depots) depot.position = { x: 500, y: 500 };
  const [stranger] = world.strangers;
  stranger.vessel.position = pointAlong(world.vessel.position, course, miles);
  stranger.vessel.heading = course;
  stranger.target = pointAlong(stranger.vessel.position, course, 100);
  stranger.radar.on = false;
  stranger.radarSwitch = Infinity;
  return world;
}

describe('missiler', () => {
  test('treffer et skip som er i søkefeltet, og etterlater et vrak', () => {
    const world = range(70, 12);
    aimMissile(world, 70);
    setSeekDistance(world, 10);
    launchMissile(world);
    const events = run(world, FLIGHT);
    expect(events).toEqual(['locked', 'hit']);
    expect(world.strangers[0].destroyed).toBe(true);
    expect(world.missiles).toEqual([]);
    expect(sights(world)).toMatchObject([{ kind: 'wreck' }]);
  });

  test('tåler en vanlig peilefeil', () => {
    for (const error of [-7, 7]) {
      const world = range(70, 12);
      aimMissile(world, 70 + error);
      setSeekDistance(world, 10);
      launchMissile(world);
      expect(run(world, FLIGHT)).toContain('hit');
    }
  });

  test('bommer når retningen eller avstanden er feil', () => {
    const wrongCourse = range(70, 12);
    aimMissile(wrongCourse, 130);
    setSeekDistance(wrongCourse, 10);
    launchMissile(wrongCourse);
    expect(run(wrongCourse, FLIGHT)).toEqual(['missed']);

    const tooShort = range(70, 16);
    aimMissile(tooShort, 70);
    setSeekDistance(tooShort, missiles.minSeekFrom);
    launchMissile(tooShort);
    expect(run(tooShort, FLIGHT)).toEqual(['missed']);

    const tooLong = range(70, 6);
    aimMissile(tooLong, 70);
    setSeekDistance(tooLong, missiles.maxSeekFrom);
    launchMissile(tooLong);
    expect(run(tooLong, FLIGHT)).toEqual(['missed']);
  });

  test('søkeren blir hørt, så et bomskudd lokker skipet nærmere', () => {
    const world = range(70, 16);
    aimMissile(world, 70);
    setSeekDistance(world, missiles.minSeekFrom);
    launchMissile(world);
    expect(world.strangers[0].hunt).toBeNull();
    run(world, FLIGHT);
    expect(world.strangers[0].hunt?.startedBy).toBe('missile');
    const before = distance(world.vessel.position, world.strangers[0].vessel.position);
    run(world, 600);
    expect(distance(world.vessel.position, world.strangers[0].vessel.position)).toBeLessThan(before);
  });

  test('lageret tar slutt og fylles på når et nytt depot blir besøkt', () => {
    const world = range(70, 100);
    for (let i = 0; i < missiles.startStock + 2; i++) launchMissile(world);
    expect(world.missiles).toHaveLength(missiles.startStock);
    expect(canLaunch(world)).toBe(false);
    world.depots[0].position = world.vessel.position;
    run(world, 5);
    expect(world.launcher.stock).toBe(missiles.depotStock);
  });

  test('et missil følger innstillingene det hadde da det ble skutt', () => {
    const world = range(70, 100);
    aimMissile(world, 90);
    launchMissile(world);
    aimMissile(world, 180);
    run(world, 60);
    expect(world.missiles[0].position.x).toBeCloseTo(missiles.speed / 60);
    expect(world.missiles[0].position.y).toBeCloseTo(world.vessel.position.y);
  });

  test('søkeavstanden holdes innenfor grensene', () => {
    const world = range(70, 100);
    setSeekDistance(world, 999);
    expect(world.launcher.seekFrom).toBe(missiles.maxSeekFrom);
    setSeekDistance(world, 0);
    expect(world.launcher.seekFrom).toBe(missiles.minSeekFrom);
  });

  test('et ødelagt skip sees, høres og jakter ikke mer', () => {
    const world = range(0, 2);
    aimMissile(world, 0);
    setSeekDistance(world, 2);
    launchMissile(world);
    expect(run(world, FLIGHT)).toContain('hit');
    const wreck = sights(world)[0].position;
    world.vessel.position = wreck;
    world.bearings = [];
    setRadar(world, true);
    run(world, 600);
    expect(world.defeat).toBeNull();
    expect(world.strangers[0].hunt).toBeNull();
    expect(world.bearings).toEqual([]);
    expect(heatSources(world)).toEqual([]);
    expect(sights(world)).toHaveLength(1);
  });

  test('et missil i luften når målet er borte, faller ned uten treff', () => {
    const world = range(70, 12);
    aimMissile(world, 70);
    setSeekDistance(world, 10);
    launchMissile(world);
    run(world, 20);
    launchMissile(world);
    const events = run(world, FLIGHT);
    expect(events.filter((e) => e === 'hit')).toHaveLength(1);
    expect(events.filter((e) => e === 'missed')).toHaveLength(1);
    expect(world.missiles).toEqual([]);
  });
});
