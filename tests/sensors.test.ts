import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { pointAlong } from '../src/sim/geometry';
import { cellCorner, cellOf, columnName, rowName } from '../src/sim/grid';
import { aimInfrared, heatSources, infraredCourse } from '../src/sim/infrared';
import { removeMark, setMarkKind } from '../src/sim/marks';
import { operationLog, operationMessage, radioStrength, tuneRadio } from '../src/sim/radio';
import { orderCourse, orderSpeed } from '../src/sim/vessel';
import { advanceWorld, createWorld, sights, type World, type WorldEvent } from '../src/sim/world';

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const { radio, infrared, grid } = CONFIG;

function run(world: World, seconds: number): WorldEvent[] {
  return Array.from({ length: seconds }, () => advanceWorld(world)).flat();
}

/** Flytter alt langt unna, så testen bare har det den selv legger inn. */
function emptyWorld(): World {
  const world = createWorld(1);
  for (const depot of world.depots) depot.position = { x: 500, y: 500 };
  moveStranger(world, 0, 900);
  return world;
}

function moveStranger(world: World, course: number, miles: number): void {
  const { stranger } = world;
  stranger.vessel.position = pointAlong(world.vessel.position, course, miles);
  stranger.radar.on = false;
  stranger.radarSwitch = Infinity;
}

describe('rutenett', () => {
  test('navngir rutene fra nordvest', () => {
    const corner = (-grid.cells / 2) * grid.cellSize;
    const first = cellOf({ x: corner + 1, y: corner + 1 });
    expect(columnName(first.column) + rowName(first.row)).toBe('A1');
    const last = cellOf({ x: -corner - 1, y: -corner - 1 });
    expect(columnName(last.column) + rowName(last.row)).toBe('X24');
  });

  test('ruta inneholder depotet i alle spill', () => {
    for (const seed of SEEDS) {
      for (const { position } of createWorld(seed).depots) {
        const corner = cellCorner(cellOf(position));
        for (const axis of ['x', 'y'] as const) {
          expect(position[axis]).toBeGreaterThanOrEqual(corner[axis]);
          expect(position[axis]).toBeLessThanOrEqual(corner[axis] + grid.cellSize);
        }
      }
    }
  });
});

describe('radio', () => {
  /** Alt operasjonen forteller i løpet av tiden, med tidspunktet det ble sendt. */
  function listen(world: World, messages: number) {
    const heard = [];
    for (let i = 0; i < messages * radio.messageSeconds; i++) {
      if (advanceWorld(world).some((e) => e.type === 'message')) heard.push(operationMessage(world)!);
    }
    return heard;
  }

  /** Et skip som ikke finner spilleren mens testen lytter. */
  function quietWorld(seed = 1): World {
    const world = createWorld(seed);
    world.stranger.vessel.maxSpeed = 0;
    world.stranger.vessel.speed = 0;
    return world;
  }

  test('står på operasjonsfrekvensen fra start, og den er på et trinn i båndet', () => {
    for (const seed of SEEDS) {
      const { radio: own } = createWorld(seed);
      expect(own.frequency).toBe(own.operation);
      expect(own.operation % radio.step).toBe(0);
      expect(own.operation).toBeGreaterThanOrEqual(radio.minFrequency);
      expect(own.operation).toBeLessThanOrEqual(radio.maxFrequency);
    }
  });

  test('frekvensen holdes på trinnene og innenfor båndet', () => {
    const world = createWorld(1);
    tuneRadio(world, 4449);
    expect(world.radio.frequency).toBe(4400);
    tuneRadio(world, 99999);
    expect(world.radio.frequency).toBe(radio.maxFrequency);
    tuneRadio(world, 0);
    expect(world.radio.frequency).toBe(radio.minFrequency);
  });

  test('signalet blir sterkere nærmere senderen', () => {
    const world = createWorld(1);
    world.stranger.destroyed = true;
    const strengths = [4, 2, 1, 0].map((steps) => {
      tuneRadio(world, world.radio.operation - steps * radio.step);
      return radioStrength(world);
    });
    expect(strengths).toEqual([...strengths].sort((a, b) => a - b));
    expect(strengths.at(-1)).toBe(1);
  });

  test('operasjonen gir kolonne og rad for ett depot om gangen, og hvor fienden er sett', () => {
    const world = quietWorld();
    const heard = listen(world, 9);
    expect(heard).toHaveLength(9);
    const depots = heard.filter((m) => m.kind === 'depot');
    expect(depots).toHaveLength(6);
    world.depots.forEach(({ position }, i) => {
      const { column, row } = cellOf(position);
      expect(depots[2 * i]).toMatchObject({ column, row: null });
      expect(depots[2 * i + 1]).toMatchObject({ column, row });
    });
    const enemy = cellOf(world.stranger.vessel.position);
    for (const { kind, ...message } of heard) if (kind === 'sighting') expect(message).toMatchObject(enemy);
  });

  test('på en annen frekvens kommer det ingenting, men meldingen går ikke tapt', () => {
    const world = quietWorld();
    tuneRadio(world, world.radio.operation === radio.minFrequency ? radio.maxFrequency : radio.minFrequency);
    expect(listen(world, 3)).toEqual([]);
    tuneRadio(world, world.radio.operation);
    const [first] = listen(world, 3).filter((m) => m.kind === 'depot');
    expect(first).toMatchObject({ column: cellOf(world.depots[0].position).column, row: null });
  });

  test('ruta til hvert depot gjentas så lenge depotet ikke er sett', () => {
    const world = quietWorld();
    listen(world, 9);
    const repeated = listen(world, 9).filter((m) => m.kind === 'depot');
    for (const { position } of world.depots) {
      expect(repeated.filter((m) => cellOf(position).column === m.column && cellOf(position).row === m.row)).toHaveLength(2);
    }
  });

  test('loggen har hvert depot én gang og bare de siste observasjonene', () => {
    const world = quietWorld();
    listen(world, 30);
    const log = operationLog(world);
    expect(log.filter((m) => m.kind === 'depot')).toHaveLength(world.depots.length);
    expect(log.filter((m) => m.kind === 'sighting')).toHaveLength(radio.loggedSightings);
    expect(log.map((m) => m.time)).toEqual(log.map((m) => m.time).sort((a, b) => b - a));
    world.depots[1].track.number = 1;
    expect(operationLog(world).filter((m) => m.done)).toHaveLength(1);
  });

  test('en hel depotrute merkes på kartet én gang, til depotet er sett', () => {
    const world = quietWorld();
    listen(world, 9);
    expect(world.marks.map((m) => [m.kind, m.depot, cellOf(m.position)])).toEqual(
      world.depots.map(({ position }, i) => ['depot', i, cellOf(position)]),
    );
    // Det spilleren sletter, kommer ikke tilbake, og det spilleren endrer, blir et eget notat.
    removeMark(world, world.marks[0].id);
    setMarkKind(world, world.marks[0].id, 'unknown');
    listen(world, 9);
    world.depots.forEach((d) => (d.track.number = 1));
    run(world, 1);
    expect(world.marks.map((m) => [m.kind, m.depot])).toEqual([['unknown', null]]);
  });

  test('et depot som er sett, meldes ikke mer', () => {
    const world = quietWorld();
    listen(world, 2);
    world.depots[0].track.number = 1;
    for (const message of listen(world, 12)) {
      if (message.kind === 'depot') expect(message.column).not.toBeNull();
    }
    expect(world.depots[0].briefing.row && world.depots[1].briefing.row).toBe(true);
    world.depots.forEach((d) => (d.track.number = 1));
    expect(listen(world, 6).every((m) => m.kind === 'sighting')).toBe(true);
  });
});

describe('infrarødt', () => {
  test('ser bare i den retningen sensoren peker', () => {
    const world = emptyWorld();
    world.depots[0].position = pointAlong(world.vessel.position, 350, 2);
    aimInfrared(world, 10);
    expect(heatSources(world)).toHaveLength(1);
    expect(heatSources(world)[0].course).toBeCloseTo(350);
    aimInfrared(world, 350 + infrared.fieldOfView / 2 + 1);
    expect(heatSources(world)).toEqual([]);
  });

  test('følger med når skipet svinger', () => {
    const world = emptyWorld();
    aimInfrared(world, 330);
    world.vessel.speed = 20;
    orderSpeed(world.vessel, 20);
    orderCourse(world.vessel, 100);
    run(world, 600);
    expect(infraredCourse(world)).toBeCloseTo(world.vessel.heading - 30);
    expect(infraredCourse(world)).toBeCloseTo(70, 0);
    // En ny retning velges fortsatt som en kurs på kartet.
    aimInfrared(world, 180);
    expect(infraredCourse(world)).toBeCloseTo(180, 0);
  });

  test('ser et skip lenger unna enn et depot, og sterkere når det er nærmere', () => {
    const world = emptyWorld();
    aimInfrared(world, 90);
    world.depots[0].position = pointAlong(world.vessel.position, 90, infrared.depotRange + 0.1);
    expect(heatSources(world)).toEqual([]);
    moveStranger(world, 90, infrared.depotRange + 0.1);
    const [far] = heatSources(world);
    moveStranger(world, 90, 2);
    expect(heatSources(world)[0].strength).toBeGreaterThan(far.strength);
    moveStranger(world, 90, infrared.vesselRange + 0.1);
    expect(heatSources(world)).toEqual([]);
  });

  test('avslører verken spilleren eller hva kilden er', () => {
    const world = emptyWorld();
    moveStranger(world, 90, 6);
    world.stranger.vessel.speed = 0;
    aimInfrared(world, 90);
    const events = run(world, 60);
    expect(events).toHaveLength(1);
    expect(events[0].type).toBe('heat');
    expect(sights(world)).toEqual([]);
    expect(world.stranger.hunt).toBeNull();
  });

  test('varsler ikke på nytt når spilleren dreier sensoren bort og tilbake', () => {
    const world = emptyWorld();
    world.depots[0].position = pointAlong(world.vessel.position, 0, 2);
    expect(run(world, 5)).toHaveLength(1);
    aimInfrared(world, 180);
    run(world, 60);
    aimInfrared(world, 0);
    expect(run(world, 5)).toEqual([]);
  });

  test('funne depoter forstyrrer ikke bildet', () => {
    const world = emptyWorld();
    world.depots[0].position = pointAlong(world.vessel.position, 0, 2);
    world.depots[0].track.number = 1;
    expect(heatSources(world)).toEqual([]);
  });

  test('dekker en hel rute fra midten, så radio og infrarødt er nok til å finne et depot', () => {
    expect(infrared.depotRange).toBeGreaterThan((grid.cellSize / 2) * Math.SQRT2);
  });
});
