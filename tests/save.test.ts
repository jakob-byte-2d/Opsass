import { describe, expect, it } from 'vitest';
import { sendDrone } from '../src/sim/drones';
import { addMark } from '../src/sim/marks';
import { launchMissile } from '../src/sim/missiles';
import { setRadar } from '../src/sim/radar';
import { packWorld, unpackWorld } from '../src/sim/save';
import { dropDecoy } from '../src/sim/threats';
import { install, LATER_UPGRADES } from '../src/sim/upgrades';
import { orderCourse, orderSpeed } from '../src/sim/vessel';
import { advanceWorld, createWorld, type World } from '../src/sim/world';

/** Et spill midt i kamp, med noe av alt i luften. */
function battle(seed: number): World {
  const world = createWorld(seed);
  for (const upgrade of ['listening', ...LATER_UPGRADES] as const) install(world, upgrade);
  const [stranger] = world.strangers;
  stranger.vessel.position = { x: world.vessel.position.x + 7, y: world.vessel.position.y - 7 };
  setRadar(world, true);
  orderSpeed(world.vessel, 10);
  orderCourse(world.vessel, 200);
  for (let i = 0; i < 400; i++) advanceWorld(world);
  addMark(world, { x: 1, y: 2 });
  sendDrone(world);
  launchMissile(world);
  dropDecoy(world);
  for (let i = 0; i < 5; i++) advanceWorld(world);
  return world;
}

const stored = (change: (save: any) => void): string => {
  const save = JSON.parse(packWorld(createWorld(3)));
  change(save);
  return JSON.stringify(save);
};

describe('lagring', () => {
  it('fortsetter nøyaktig som spillet ville gjort uten lagring', () => {
    const played = battle(7);
    expect(played.echoes.length).toBeGreaterThan(0);
    expect(played.hangar.out).toHaveLength(1);
    expect(played.missiles).toHaveLength(1);
    expect(played.decoys.burning).toHaveLength(1);
    let restored = unpackWorld(packWorld(played))!;
    for (let i = 0; i < 1500; i++) {
      expect(advanceWorld(restored)).toEqual(advanceWorld(played));
      if (i % 100 === 0) restored = unpackWorld(packWorld(restored))!;
    }
    expect(packWorld(restored)).toBe(packWorld(played));
  });

  it('beholder et tapt spill', () => {
    const world = createWorld(3);
    world.defeat = 'shot';
    expect(unpackWorld(packWorld(world))?.defeat).toBe('shot');
  });

  it('avviser ødelagt tekst og andre utgaver', () => {
    for (const text of ['', 'null', '{}', packWorld(createWorld(3)).slice(0, -20)]) {
      expect(unpackWorld(text)).toBeNull();
    }
    expect(unpackWorld(stored((save) => (save.version = 0)))).toBeNull();
  });

  it('avviser et spill som mangler felter dagens utgave trenger', () => {
    expect(unpackWorld(stored(() => {}))).not.toBeNull();
    expect(unpackWorld(stored(({ world }) => delete world.hangar))).toBeNull();
    expect(unpackWorld(stored(({ world }) => delete world.strangers[2].guns.readyAt))).toBeNull();
    expect(unpackWorld(stored(({ world }) => (world.vessel.speed = 'fast')))).toBeNull();
  });
});
