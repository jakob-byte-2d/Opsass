import { expect, test } from 'vitest';
import { tuneRadio } from '../src/sim/radio';
import { interceptLog, say, type ChatterKind, type Speaker } from '../src/sim/codes';
import { CONFIG } from '../src/sim/config';
import { pointAlong } from '../src/sim/geometry';
import { cellOf } from '../src/sim/grid';
import { advanceWorld, createWorld, destroyStranger, hunt, type World } from '../src/sim/world';
import { clipsOf, lineOf } from '../src/view/radio/chatter';
import LINES from '../src/view/radio/lines.json';
import OFFSETS from '../src/view/radio/voices.json';

const { codes, radio } = CONFIG;

/** Meldingene spilleren hører mens tiden går. */
function run(world: World, seconds: number) {
  return Array.from({ length: seconds }, () => advanceWorld(world))
    .flat()
    .flatMap((e) => (e.type === 'intercepted' ? [e.intercept] : []));
}

function kinds(world: World, seconds: number): (ChatterKind | undefined)[] {
  return run(world, seconds).map((i) => i.message?.kind);
}

function keyed(seed = 1, hasKey = true): World {
  const world = createWorld(seed);
  world.coded.hasKey = hasKey;
  return world;
}

test('de tre frekvensene ligger fra hverandre i alle spill', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const world = keyed(seed);
    const all = [world.radio.operation, world.coded.frequency, world.mission.beacon].sort((a, b) => a - b);
    expect(all[1] - all[0]).toBeGreaterThanOrEqual(radio.minGap);
    expect(all[2] - all[1]).toBeGreaterThanOrEqual(radio.minGap);
  }
});

test('uten nøkkel er meldingen bare kode og varsles én gang, og nøkkelen leser også de gamle', () => {
  const world = keyed(1, false);
  const heard = run(world, 3 * codes.patrolSeconds);
  expect(heard).toHaveLength(1);
  expect(heard[0].message).toBeNull();
  expect(heard[0].cipher).toMatch(/^[A-Z]{4} [A-Z]{4} [A-Z]{4}$/);
  world.coded.hasKey = true;
  expect(interceptLog(world)).toHaveLength(3);
  expect(interceptLog(world).every((i) => i.message !== null)).toBe(true);
});

test('på patrulje snakker både skipene og stasjonene, og sier av og til hvor de er', () => {
  const world = keyed();
  const places: { speaker: unknown; kind: ChatterKind; cell: unknown }[] = [];
  for (let i = 0; i < 24 * codes.patrolSeconds; i++) {
    for (const { message } of run(world, 1)) {
      if (!message) continue;
      if (message.cell && message.speaker !== 'station') {
        expect(message.cell).toEqual(cellOf(world.strangers[message.speaker].vessel.position));
      };
      if (message.cell && message.kind === 'station') {
        expect(world.stations.filter((s) => s.side === 'enemy').map((s) => cellOf(s.position))).toContainEqual(message.cell);
      }
      places.push(message);
    }
  }
  expect(new Set(places.map((p) => p.speaker))).toEqual(new Set([0, 1, 2, 'station']));
  for (const kind of ['patrol', 'station'] as const) {
    const said = places.filter((p) => p.kind === kind);
    expect(said.some((p) => p.cell)).toBe(true);
    expect(said.some((p) => !p.cell)).toBe(true);
  }
});

test('operasjonen og fienden høres samtidig, uansett hvor hjulet står', () => {
  const world = keyed();
  tuneRadio(world, radio.minFrequency);
  const types = Array.from({ length: 2 * radio.messageSeconds }, () => advanceWorld(world)).flat().map((e) => e.type);
  expect(types).toContain('message');
  expect(types).toContain('intercepted');
});

test('skipet sier fra om nye spor, men ikke om det samme igjen med en gang', () => {
  const world = keyed();
  const target = { x: 0, y: 0 };
  const [stranger, other] = world.strangers;
  hunt(world, stranger, 'heard', target);
  hunt(world, stranger, 'heard', target);
  expect(kinds(world, 1)).toEqual(['heard']);
  hunt(world, stranger, 'seen', target);
  expect(kinds(world, 1)).toEqual(['spotted']);
  say(world, 'salvo', stranger);
  say(world, 'salvo', stranger);
  expect(kinds(world, 1)).toEqual(['salvo']);
  say(world, 'salvo', other);
  expect(kinds(world, 1)).toEqual(['salvo']);
});

test('en stasjon som ser spilleren, roper på skipet, og skipet svarer', () => {
  const world = keyed();
  world.stations = [
    { id: 1, side: 'enemy', position: pointAlong(world.vessel.position, 40, 5), beam: 215, found: false, lastSaw: null },
  ];
  const heard = kinds(world, 20);
  expect(heard.filter((k) => k !== 'patrol')).toEqual(['tracked', 'respond']);
});

test('skipet leter under jakten, og sier fra når det gir opp', () => {
  const world = keyed();
  world.stations = [];
  world.strangers[0].vessel.maxSpeed = world.strangers[0].vessel.speed = 0;
  world.strangers = [world.strangers[0]];
  hunt(world, world.strangers[0], 'heard', { x: 0, y: -300 });
  const heard = kinds(world, CONFIG.stranger.memorySeconds + 5);
  expect(heard).toContain('search');
  expect(heard.at(-1)).toBe('lost');
});

test('ødelagte skip slutter å sende, men stasjonene fortsetter', () => {
  const world = keyed();
  world.strangers.forEach(destroyStranger);
  expect(new Set(kinds(world, 6 * codes.patrolSeconds))).toEqual(new Set(['station']));
});

test('hver melding har korte ord og et opptak', () => {
  const speakers: Speaker[] = [0, 1, 2, 'station'];
  Object.values(LINES).forEach((kinds, i) => {
    for (const [kind, lines] of Object.entries(kinds) as [ChatterKind, string[]][]) {
      lines.forEach((line, number) => {
        expect(line.length).toBeLessThanOrEqual(80);
        const message = { speaker: speakers[i], kind, number, cell: { column: 10, row: 13 } };
        expect(lineOf(message)).toBe(`K14: ${line}`);
        expect(clipsOf(message)).toHaveLength(5);
        for (const clip of clipsOf(message)) expect(OFFSETS).toHaveProperty(clip);
      });
    }
  });
});
