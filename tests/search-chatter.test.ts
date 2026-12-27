import { expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { receiveCoded } from '../src/sim/codes';
import { equippedWorld } from './helpers';

/** Meldingene når rutinemeldingen under jakt kommer, og skipet sist så spilleren for `ago` sekunder siden. */
function chatter(ago: number): string[] {
  const world = equippedWorld(1);
  world.time = 10 * CONFIG.codes.huntSeconds;
  world.coded.offset = 0;
  const time = world.time - ago;
  world.strangers[0].hunt = { clue: 'seen', time, startedBy: 'seen', since: time };
  receiveCoded(world, []);
  return world.coded.log.map((m) => m.kind);
}

test('et skip sier at det leter bare når det ikke ser spilleren', () => {
  expect(chatter(10)).toEqual([]);
  expect(chatter(300)).toEqual(['search']);
});
