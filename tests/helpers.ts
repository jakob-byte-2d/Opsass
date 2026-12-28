import { createWorld, type World } from '../src/sim/world';

/** Et kart uten radarstasjoner og med bare ett fremmed skip. */
export function quietWorld(seed: number): World {
  const world = createWorld(seed);
  world.stations = [];
  world.strangers = [world.strangers[1]];
  return world;
}
