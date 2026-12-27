import { install, LATER_UPGRADES, FIRST_UPGRADE } from '../src/sim/upgrades';
import { createWorld, type World } from '../src/sim/world';

/** Et kart der skipet har alle systemene fra start, men vanlig skrog, og uten radarstasjoner. */
export function equippedWorld(seed: number): World {
  const world = createWorld(seed);
  for (const upgrade of [FIRST_UPGRADE, ...LATER_UPGRADES]) if (upgrade !== 'hull') install(world, upgrade);
  world.stations = [];
  return world;
}
