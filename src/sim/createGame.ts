import { CONFIG } from './config';
import { distance, pointAlong, TAU, type Point } from './geometry';
import { randomBetween } from './random';
import type { GameState } from './state';

const { world, depots: depotConfig } = CONFIG;

function insideMargin(p: Point): boolean {
  const m = depotConfig.edgeMargin;
  return p.x >= m && p.y >= m && p.x <= world.width - m && p.y <= world.height - m;
}

/**
 * Depotene legges som en kjede: hvert depot ligger innen hørevidde og godt innen
 * én tank fra det forrige. Da finnes det alltid en vei gjennom kartet.
 */
function placeDepots(source: { rngState: number }, start: Point): Point[] {
  for (;;) {
    const chain: Point[] = [start];
    for (let attempt = 0; attempt < 200 && chain.length <= depotConfig.count; attempt++) {
      const candidate = pointAlong(
        chain[chain.length - 1],
        randomBetween(source, 0, TAU),
        randomBetween(source, depotConfig.minStep, depotConfig.maxStep),
      );
      const separated = chain.every((p) => distance(p, candidate) >= depotConfig.minSeparation);
      if (insideMargin(candidate) && separated) chain.push(candidate);
    }
    if (chain.length > depotConfig.count) return chain.slice(1);
  }
}

export function createGame(seed: number): GameState {
  const source = { rngState: seed | 0 };
  const start = {
    x: world.width * randomBetween(source, 0.35, 0.65),
    y: world.height * randomBetween(source, 0.7, 0.85),
  };
  const depots = placeDepots(source, start).map((position, id) => ({
    id,
    position,
    discovered: false,
    label: null,
    nextTransmission: Math.ceil(randomBetween(source, 5, CONFIG.signals.maxFirstDelay)),
  }));

  return {
    seed,
    rngState: source.rngState,
    time: 0,
    status: 'underway',
    vessel: {
      position: start,
      heading: 0,
      destination: null,
      fuel: CONFIG.vessel.fuelCapacity,
    },
    depots,
    dockedAt: null,
    bearings: [],
  };
}
