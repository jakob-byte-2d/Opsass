/**
 * To automatiske navigatører som bare ser det spilleren ser. De brukes i testene
 * for å sjekke at kartet kan løses, og at krysspeiling lønner seg.
 */
import { advanceMinute, setDestination } from '../src/sim/advance';
import { CONFIG } from '../src/sim/config';
import { bearingTo, distance, pointAlong, TAU, type Point } from '../src/sim/geometry';
import type { Bearing, GameState } from '../src/sim/state';

export type Strategy = (state: GameState) => void;

/** Peilinger mot signaler som ikke er funnet ennå. */
function openBearings(state: GameState): Bearing[] {
  const found = new Set(state.depots.filter((d) => d.discovered).map((d) => d.label));
  return state.bearings.filter((b) => !found.has(b.label));
}

const CELL = 10;

/**
 * Det en spiller gjør med øynene: finner området der linjene samler seg. Hver rute på
 * kartet får poeng etter hvor godt den passer med alle peilingene. `spread` er hvor
 * mange km usikkerhet som er igjen.
 */
export function estimate(bearings: Bearing[]): { center: Point; spread: number } {
  const { errorSd, errorMax, receptionRange } = CONFIG.signals;
  let [sum, sx, sy, sxx, syy] = [0, 0, 0, 0, 0];
  for (let x = CELL / 2; x < CONFIG.world.width; x += CELL) {
    for (let y = CELL / 2; y < CONFIG.world.height; y += CELL) {
      let misfit = 0;
      for (const { origin, angle } of bearings) {
        const range = distance(origin, { x, y });
        const error = Math.abs(((bearingTo(origin, { x, y }) - angle + 3 * Math.PI) % TAU) - Math.PI);
        // Ruta har en utstrekning, så nære ruter får litt slingringsmonn.
        const slack = CELL / Math.max(range, CELL);
        if (range > receptionRange + CELL || error > errorMax + slack) misfit += 20;
        else misfit += (error / (errorSd + slack / 2)) ** 2 / 2;
      }
      const weight = Math.exp(-misfit);
      sum += weight;
      sx += weight * x;
      sy += weight * y;
      sxx += weight * x * x;
      syy += weight * y * y;
    }
  }
  const center = { x: sx / sum, y: sy / sum };
  const variance = sxx / sum - center.x ** 2 + (syy / sum - center.y ** 2);
  return { center, spread: Math.sqrt(Math.max(0, variance)) };
}

/** Seiler langs siste peiling av det første signalet som ble hørt. */
export const followLatest: Strategy = (state) => {
  const open = openBearings(state);
  if (open.length === 0) return;
  const latest = open.filter((b) => b.label === open[0].label).at(-1)!;
  setDestination(state, pointAlong(latest.origin, latest.angle, 300));
};

/** Seiler på skrå av peilingen til linjene samler seg, og så dit de krysser. */
export const crossAndGo: Strategy = (state) => {
  const open = openBearings(state);
  if (open.length === 0) return;
  const here = state.vessel.position;
  const targets = [...new Set(open.map((b) => b.label))]
    .map((label) => {
      const own = open.filter((b) => b.label === label);
      return { ...estimate(own), latest: own.at(-1)! };
    })
    .sort((a, b) => distance(here, a.center) - distance(here, b.center));
  const { center, spread, latest } = targets[0];
  if (spread < 45) {
    setDestination(state, center);
    return;
  }
  const middle = { x: CONFIG.world.width / 2, y: CONFIG.world.height / 2 };
  const [side] = [-1, 1]
    .map((sign) => pointAlong(here, latest.angle + sign * 0.5, 120))
    .sort((a, b) => distance(a, middle) - distance(b, middle));
  setDestination(state, side);
};

/** Spiller til seier eller tom tank. Strategien får velge ny kurs etter hver hendelse. */
export function play(state: GameState, strategy: Strategy): GameState {
  while (state.status === 'underway') {
    if (advanceMinute(state).length > 0) strategy(state);
  }
  return state;
}
