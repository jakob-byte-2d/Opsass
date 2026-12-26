import { expect, test } from 'vitest';
import { pointAlong } from '../src/sim/geometry';
import { addMark, removeMark, setMarkKind } from '../src/sim/marks';
import { echoPosition, setRadar } from '../src/sim/radar';
import { orderSpeed } from '../src/sim/vessel';
import { advanceWorld, createWorld } from '../src/sim/world';

test('markeringer kan settes, endres og slettes hver for seg', () => {
  const world = createWorld(1);
  const a = addMark(world, { x: 1, y: 2 });
  const b = addMark(world, { x: 3, y: 4 }, 'depot');
  setMarkKind(world, a.id, 'vessel');
  expect(world.marks.map((m) => m.kind)).toEqual(['vessel', 'depot']);
  removeMark(world, a.id);
  const c = addMark(world, { x: 5, y: 6 });
  expect(c.id).not.toBe(b.id);
  expect(world.marks).toEqual([b, c]);
});

test('en markering blir stående og påvirker ikke spillet', () => {
  const play = (mark: boolean) => {
    const world = createWorld(3);
    setRadar(world, true);
    if (mark) addMark(world, { x: 1, y: 2 });
    for (let i = 0; i < 1000; i++) advanceWorld(world);
    return world;
  };
  const marked = play(true);
  expect(marked.marks.filter((m) => m.depot === null)).toHaveLength(1);
  // Radioen setter også markeringer, og id-ene avhenger av hvor mange som finnes.
  expect({ ...marked, marks: [] }).toEqual({ ...play(false), marks: [] });
});

test('et ekko peker på stedet det kom fra, også når skipet flyr', () => {
  const world = createWorld(1);
  const place = pointAlong(world.vessel.position, 90, 5);
  world.depots[0].position = place;
  world.vessel.speed = 20;
  orderSpeed(world.vessel, 20);
  setRadar(world, true);
  for (let i = 0; i < 300; i++) advanceWorld(world);
  const hits = world.echoes.filter((e) => {
    const at = echoPosition(e);
    return Math.hypot(at.x - place.x, at.y - place.y) < 0.4;
  });
  expect(hits.length).toBeGreaterThanOrEqual(2);
});
