import { CONFIG } from './config';
import { distance, pointAlong, type Point } from './geometry';
import { randomBetween, type RandomSource } from './random';
import type { World, WorldEvent } from './world';

/** Oppdraget: finn den savnede soldaten, plukk opp og fly tilbake til basen. */
export interface Mission {
  /** Der skipet starter, og der turen slutter. */
  base: Point;
  /** Der soldaten er. Visningen skal bruke `knownSoldier()`. */
  soldier: Point;
  /** Området soldaten er i. Det er kjent fra start. */
  search: { center: Point; radius: number };
  /** Frekvensen til nødsenderen, i kHz. Den er oppgitt fra start. */
  beacon: number;
  /** Om skipet eller en drone har sett soldaten. */
  found: boolean;
  /** Når soldaten kom om bord. */
  aboardAt: number | null;
  /** Om skipet er nær nok til å plukke opp, så varselet om farten bare kommer én gang. */
  inReach: boolean;
  lastHeat: number | null;
}

const config = CONFIG.mission;

export function createMission(source: RandomSource, base: Point, threats: Point[], beacon: number): Mission {
  let soldier: Point;
  do {
    soldier = {
      x: randomBetween(source, -config.side, config.side),
      y: randomBetween(source, config.north, config.south),
    };
  } while (threats.some((t) => distance(t, soldier) < config.stationGap));
  const center = pointAlong(soldier, randomBetween(source, 0, 360), randomBetween(source, 0, config.searchError));
  return {
    base,
    soldier,
    search: { center, radius: config.searchRadius },
    beacon,
    found: false,
    aboardAt: null,
    inReach: false,
    lastHeat: null,
  };
}

/** Der soldaten er, når den er funnet og ikke er om bord. */
export function knownSoldier({ mission }: World): Point | null {
  return mission.found && mission.aboardAt === null ? mission.soldier : null;
}

/** Hvor sterk nødsenderen er her, fra 0 (for langt unna) til 1 (helt inntil). */
export function beaconStrength({ mission, vessel }: World): number {
  if (mission.aboardAt !== null) return 0;
  return Math.max(0, 1 - distance(vessel.position, mission.soldier) / config.beaconRange);
}

/** Oppdraget er løst når soldaten er tilbake på basen. */
export function isRescued({ mission, vessel }: World): boolean {
  return mission.aboardAt !== null && distance(vessel.position, mission.base) <= config.homeRange;
}

export function advanceMission(world: World, events: WorldEvent[]): void {
  const { mission, vessel, hangar } = world;
  if (mission.aboardAt !== null) return;
  const miles = distance(vessel.position, mission.soldier);
  const isSeen =
    miles <= config.sightRange ||
    hangar.out.some((d) => distance(d.position, mission.soldier) <= CONFIG.drones.sightRange);
  if (isSeen && !mission.found) {
    mission.found = true;
    events.push({ type: 'located', position: mission.soldier });
  }
  const inReach = miles <= config.pickupRange;
  if (inReach && vessel.speed <= config.pickupSpeed) {
    mission.aboardAt = world.time;
    events.push({ type: 'aboard' });
  } else if (inReach && !mission.inReach) events.push({ type: 'tooFast' });
  mission.inReach = inReach;
}
