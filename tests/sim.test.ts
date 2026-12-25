import { describe, expect, test } from 'vitest';
import {
  advanceMinute,
  fuelForDistance,
  remainingRange,
  setDestination,
  stop,
} from '../src/sim/advance';
import { CONFIG } from '../src/sim/config';
import { createGame } from '../src/sim/createGame';
import { bearingTo, distance, pointAlong } from '../src/sim/geometry';
import type { GameEvent, GameState } from '../src/sim/state';
import { crossAndGo, followLatest, play } from './navigators';

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const { world, vessel, signals, depots } = CONFIG;

function run(state: GameState, minutes: number): GameEvent[] {
  return Array.from({ length: minutes }, () => advanceMinute(state)).flat();
}

/** Et spill der ingen depoter sender eller ligger i veien. */
function quietGame(): GameState {
  const state = createGame(1);
  state.vessel.position = { x: 300, y: 700 };
  state.depots.forEach((d, i) => {
    d.position = { x: 20 + i * 30, y: 20 };
    d.nextTransmission = Infinity;
  });
  return state;
}

describe('geometri', () => {
  test('peiling er 0 mot nord og øker med klokka', () => {
    const o = { x: 0, y: 0 };
    expect(bearingTo(o, { x: 0, y: -1 })).toBeCloseTo(0);
    expect(bearingTo(o, { x: 1, y: 0 })).toBeCloseTo(Math.PI / 2);
    expect(bearingTo(o, { x: 0, y: 1 })).toBeCloseTo(Math.PI);
    expect(bearingTo(o, { x: -1, y: 0 })).toBeCloseTo(1.5 * Math.PI);
  });

  test('pointAlong og bearingTo er motsatte av hverandre', () => {
    const from = { x: 40, y: 90 };
    const to = pointAlong(from, 4, 25);
    expect(bearingTo(from, to)).toBeCloseTo(4);
    expect(distance(from, to)).toBeCloseTo(25);
  });
});

describe('nytt spill', () => {
  test('samme frø og samme valg gir samme spill', () => {
    expect(play(createGame(7), followLatest)).toEqual(play(createGame(7), followLatest));
    expect(createGame(7)).not.toEqual(createGame(8));
  });

  test('kartet starter tomt', () => {
    const state = createGame(3);
    expect(state.bearings).toEqual([]);
    expect(state.depots).toHaveLength(3);
    expect(state.depots.every((d) => !d.discovered && d.label === null)).toBe(true);
  });

  test('hvert depot kan høres og nås fra det forrige', () => {
    for (const seed of SEEDS) {
      const state = createGame(seed);
      const chain = [state.vessel.position, ...state.depots.map((d) => d.position)];
      for (let i = 1; i < chain.length; i++) {
        const step = distance(chain[i - 1], chain[i]);
        expect(step).toBeLessThan(signals.receptionRange);
        expect(fuelForDistance(step)).toBeLessThan(vessel.fuelCapacity * 0.7);
        expect(chain[i].x).toBeGreaterThanOrEqual(depots.edgeMargin);
        expect(chain[i].x).toBeLessThanOrEqual(world.width - depots.edgeMargin);
        expect(chain[i].y).toBeGreaterThanOrEqual(depots.edgeMargin);
        expect(chain[i].y).toBeLessThanOrEqual(world.height - depots.edgeMargin);
      }
    }
  });
});

describe('fartøy og drivstoff', () => {
  test('seiler til målet, stopper og bruker drivstoffet som var beregnet', () => {
    const state = quietGame();
    setDestination(state, { x: 300, y: 600 });
    const events = run(state, 200);
    expect(state.vessel.position).toEqual({ x: 300, y: 600 });
    expect(state.vessel.destination).toBeNull();
    expect(events).toEqual([{ type: 'arrived' }]);
    expect(vessel.fuelCapacity - state.vessel.fuel).toBeCloseTo(fuelForDistance(100));
  });

  test('å ligge stille koster litt, å seile koster mer', () => {
    const idle = quietGame();
    const sailing = quietGame();
    setDestination(sailing, { x: 300, y: 500 });
    run(idle, 60);
    run(sailing, 60);
    expect(idle.vessel.fuel).toBeLessThan(vessel.fuelCapacity);
    expect(sailing.vessel.fuel).toBeLessThan(idle.vessel.fuel);
  });

  test('stopp avbryter kursen', () => {
    const state = quietGame();
    setDestination(state, { x: 300, y: 500 });
    run(state, 10);
    stop(state);
    const position = { ...state.vessel.position };
    run(state, 10);
    expect(state.vessel.position).toEqual(position);
  });

  test('mål utenfor kartet flyttes inn til kanten', () => {
    const state = quietGame();
    setDestination(state, { x: -50, y: 9999 });
    expect(state.vessel.destination).toEqual({ x: 0, y: world.height });
  });

  test('tom tank avslutter spillet omtrent der rekkevidden sa', () => {
    const state = quietGame();
    state.vessel.fuel = 20;
    const start = state.vessel.position;
    const range = remainingRange(state);
    setDestination(state, { x: 300, y: 100 });
    const events = run(state, 2000);
    expect(state.status).toBe('stranded');
    expect(events).toEqual([{ type: 'stranded' }]);
    expect(Math.abs(distance(start, state.vessel.position) - range)).toBeLessThan(1);
  });
});

describe('depoter', () => {
  test('oppdages på synsavstand, fyller tanken og teller ned', () => {
    const state = quietGame();
    state.vessel.fuel = 30;
    state.depots[1].position = { x: 300, y: 650 };
    setDestination(state, { x: 300, y: 650 });
    const events = run(state, 100);
    expect(events).toContainEqual({ type: 'discovered', label: 'A', remaining: 2 });
    expect(state.vessel.fuel).toBe(vessel.fuelCapacity);
  });

  test('kan brukes igjen når fartøyet kommer tilbake', () => {
    const state = quietGame();
    state.depots[0].position = { x: 300, y: 650 };
    for (const y of [650, 600, 650]) {
      setDestination(state, { x: 300, y });
      run(state, 110);
    }
    expect(state.vessel.fuel).toBe(vessel.fuelCapacity);
    expect(state.depots[0].discovered).toBe(true);
  });

  test('spillet er vunnet når alle er funnet', () => {
    const state = quietGame();
    state.depots[0].discovered = state.depots[1].discovered = true;
    state.depots[2].position = { x: 300, y: 690 };
    const events = run(state, 5);
    expect(state.status).toBe('won');
    expect(events.at(-1)).toEqual({ type: 'won' });
  });
});

describe('signaler', () => {
  test('gir peiling innen hørevidde og ikke utenfor', () => {
    const state = quietGame();
    state.depots[0].position = { x: 300, y: 700 - signals.receptionRange + 5 };
    state.depots[1].position = { x: 300, y: 700 - signals.receptionRange - 5 };
    state.depots[0].nextTransmission = state.depots[1].nextTransmission = 1;
    const events = run(state, 2);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: 'bearing', firstContact: true });
    expect(state.bearings).toHaveLength(1);
    expect(state.bearings[0].origin).toEqual({ x: 300, y: 700 });
  });

  test('peilingene spriter rundt riktig retning, men aldri mer enn største feil', () => {
    const state = quietGame();
    state.depots[0].position = { x: 300, y: 500 };
    const errors: number[] = [];
    for (let i = 0; i < 2000; i++) {
      state.depots[0].nextTransmission = 0;
      advanceMinute(state);
      state.vessel.fuel = vessel.fuelCapacity;
      const { angle } = state.bearings.at(-1)!;
      errors.push(angle > Math.PI ? angle - 2 * Math.PI : angle);
    }
    const mean = errors.reduce((a, b) => a + b) / errors.length;
    expect(Math.abs(mean)).toBeLessThan(signals.errorSd / 5);
    expect(Math.max(...errors.map(Math.abs))).toBeLessThanOrEqual(signals.errorMax + 1e-9);
    expect(Math.max(...errors.map(Math.abs))).toBeGreaterThan(signals.errorSd);
  });

  test('et funnet depot slutter å sende', () => {
    const state = quietGame();
    state.depots[0].position = { x: 300, y: 690 };
    state.depots[0].nextTransmission = 1;
    expect(run(state, 500).filter((e) => e.type === 'bearing')).toEqual([]);
  });

  test('første signal kommer tidlig i alle spill', () => {
    for (const seed of SEEDS) {
      const events = run(createGame(seed), signals.maxFirstDelay);
      expect(events.some((e) => e.type === 'bearing')).toBe(true);
    }
  });
});

describe('balanse', () => {
  const seeds = SEEDS.slice(0, 100);
  const winRate = (strategy: typeof followLatest) =>
    seeds.filter((seed) => play(createGame(seed), strategy).status === 'won').length / seeds.length;

  test('en navigatør som krysser peilinger, finner som regel alle depotene', () => {
    expect(winRate(crossAndGo)).toBeGreaterThan(0.85);
  }, 30_000);

  test('spillet kan også vinnes ved å bare følge siste signal', () => {
    expect(winRate(followLatest)).toBeGreaterThan(0.8);
  }, 30_000);
});
