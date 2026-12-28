import { expect, test } from 'vitest';
import { tuneRadio } from '../src/sim/radio';
import { interceptLog, say, type ChatterKind, type Speaker } from '../src/sim/codes';
import { CONFIG } from '../src/sim/config';
import { pointAlong } from '../src/sim/geometry';
import { cellOf } from '../src/sim/grid';
import { advanceWorld, createWorld, destroyStranger, hunt, type World } from '../src/sim/world';
import { clipsOf, lineOf } from '../src/view/radio/chatter';
import RADIO from '../src/view/radio/lines.json';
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

test('på patrulje snakker både skipene og stasjonene, men sier aldri hvor de er', () => {
  const world = keyed();
  const places: { speaker: unknown; kind: ChatterKind; cell: unknown }[] = [];
  for (let i = 0; i < 24 * codes.patrolSeconds; i++) {
    for (const { message } of run(world, 1)) {
      if (!message) continue;
      places.push(message);
    }
  }
  expect(new Set(places.map((p) => p.speaker))).toEqual(new Set([0, 1, 2, 'station']));
  for (const kind of ['patrol', 'station'] as const) {
    const said = places.filter((p) => p.kind === kind);
    expect(said.length).toBeGreaterThan(0);
    expect(said.every((p) => p.cell === null)).toBe(true);
  }
});

test('et skip som gir opp jakten, og en stasjon som ser spilleren, oppgir ruta', () => {
  const world = keyed();
  const [stranger] = world.strangers;
  const station = world.stations.find((s) => s.side === 'enemy')!;
  const places = [cellOf(stranger.vessel.position), cellOf(station.position)];
  say(world, 'lost', stranger);
  say(world, 'tracked', station);
  expect(run(world, 1).map((i) => i.message?.cell)).toEqual(places);
});

test('fienden høres uansett hvor hjulet står', () => {
  const world = keyed();
  tuneRadio(world, radio.minFrequency);
  expect(run(world, 2 * codes.patrolSeconds).length).toBeGreaterThan(0);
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

test('hver melding er kort, sier hvem som melder, og har et opptak', () => {
  const stationKinds: ChatterKind[] = ['station', 'tracked'];
  const speakers: Speaker[] = [0, 1, 2, 'station'];
  for (const kind of Object.keys(RADIO.lines) as ChatterKind[]) {
    expect(RADIO.lines[kind].length).toBeLessThanOrEqual(40);
    for (const speaker of speakers) {
      if (kind !== 'droneSeen' && (speaker === 'station') !== stationKinds.includes(kind)) continue;
      const message = { speaker, kind, number: 1, cell: { column: 10, row: 13 }, from: null };
      expect(clipsOf(message)).toHaveLength(5);
      for (const clip of clipsOf(message)) expect(OFFSETS).toHaveProperty(clip);
    }
  }
});

test('ruta i en melding er oppgitt som stedet til den som melder', () => {
  const lost = { speaker: 0, kind: 'lost', number: 1, from: null } as const;
  expect(lineOf({ ...lost, cell: { column: 10, row: 13 } })).toBe(
    'Patrol One at K14: Contact lost. Returning to patrol.',
  );
  expect(lineOf({ ...lost, cell: null })).toBe('Patrol One: Contact lost. Returning to patrol.');
});

test('retningen en drone kom fra, både skrives og leses opp', () => {
  const seen = { speaker: 'station', kind: 'droneSeen', number: 1, cell: null, from: 45 } as const;
  expect(lineOf(seen)).toBe('Radar station: Drone detected. Came from 045°.');
  expect(clipsOf(seen)).toEqual(['station-droneSeen', 'station-0', 'station-4', 'station-5']);
});
