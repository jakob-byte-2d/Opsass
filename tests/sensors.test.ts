import { describe, expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { pointAlong } from '../src/sim/geometry';
import { cellCorner, cellOf, columnName, rowName } from '../src/sim/grid';
import { aimInfrared, heatSources, infraredCourse } from '../src/sim/infrared';
import { radioClues, radioStrength, tuneRadio } from '../src/sim/radio';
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
  test('senderne ligger på hver sin frekvens, unna der radioen starter', () => {
    for (const seed of SEEDS) {
      const world = createWorld(seed);
      const all = [world.radio.frequency, ...world.depots.map((d) => d.station.frequency)];
      all.sort((a, b) => a - b);
      for (let i = 1; i < all.length; i++) {
        expect(all[i] - all[i - 1]).toBeGreaterThanOrEqual(radio.minGap);
        expect(all[i] % radio.step).toBe(0);
      }
      expect(all.at(-1)).toBeLessThanOrEqual(radio.maxFrequency);
      expect(radioStrength(world)).toBe(0);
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
    const { frequency } = world.depots[0].station;
    const strengths = [4, 2, 1, 0].map((steps) => {
      tuneRadio(world, frequency - steps * radio.step);
      return radioStrength(world);
    });
    expect(strengths).toEqual([...strengths].sort((a, b) => a - b));
    expect(strengths.at(-1)).toBe(1);
  });

  test('to meldinger på rett frekvens gir kolonne og rad', () => {
    const world = createWorld(1);
    const { station, position } = world.depots[1];
    tuneRadio(world, station.frequency);
    const messages = run(world, 2 * radio.messageSeconds).filter((e) => e.type === 'message');
    expect(messages).toHaveLength(2);
    expect(radioClues(world)).toEqual([{ frequency: station.frequency, ...cellOf(position) }]);
    // Meldingene gjentas, men er ikke nytt lenger.
    expect(
      run(world, 2 * radio.messageSeconds).filter((e) => e.type === 'message'),
    ).toEqual([]);
  });

  test('ett trinn ved siden av gir ingen melding', () => {
    const world = createWorld(1);
    tuneRadio(world, world.depots[1].station.frequency - radio.step);
    run(world, 2 * radio.messageSeconds);
    expect(radioClues(world)).toEqual([]);
  });

  test('et funnet depot slutter å sende', () => {
    const world = createWorld(1);
    const [depot] = world.depots;
    tuneRadio(world, depot.station.frequency);
    run(world, 2 * radio.messageSeconds);
    depot.track.number = 1;
    expect(radioStrength(world)).toBe(0);
    expect(radioClues(world)).toEqual([]);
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
