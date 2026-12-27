import { describe, expect, test } from 'vitest';
import { aimDrone, hangarCourse, sendDrone } from '../src/sim/drones';
import { bearingTo } from '../src/sim/geometry';
import { aimInfrared, infraredCourse } from '../src/sim/infrared';
import { aimMissile, launcherCourse, launchMissile } from '../src/sim/missiles';
import { aimSector, sectorCourse } from '../src/sim/radar';
import { type World } from '../src/sim/world';
import { equippedWorld } from './helpers';

describe('retningen til verktøyene', () => {
  const tools = [
    ['missiler', aimMissile, launcherCourse],
    ['droner', aimDrone, hangarCourse],
    ['radarsektoren', aimSector, sectorCourse],
    ['infrarødt', aimInfrared, infraredCourse],
  ] as const;

  test.each(tools)('%s peker rett fram fra start og følger skipet', (_, aim, course) => {
    const world: World = equippedWorld(1);
    world.vessel.heading = 70;
    expect(course(world)).toBe(70);
    aim(world, 40);
    expect(course(world)).toBe(40);
    world.vessel.heading = 10;
    expect(course(world)).toBe(340);
  });

  test('et skudd og en drone går dit siktet peker nå, og svinger ikke med skipet etterpå', () => {
    const world = equippedWorld(1);
    aimMissile(world, 30);
    aimDrone(world, 330);
    world.vessel.heading = 90;
    launchMissile(world);
    sendDrone(world);
    world.vessel.heading = 200;
    expect(world.missiles[0].course).toBe(120);
    expect(bearingTo(world.vessel.position, world.hangar.out[0].target)).toBeCloseTo(60);
  });
});
