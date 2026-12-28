import { say } from './codes';
import { CONFIG } from './config';
import { detectDrone } from './drones';
import { bearingTo, distance, normalizeCourse, type Point } from './geometry';
import { addEcho, beamPasses, reportContact } from './radar';
import { randomBetween, type RandomSource } from './random';
import { has } from './upgrades';
import { afloat, hear, hunt, type World, type WorldEvent } from './world';

/** En radarstasjon på bakken. Den står stille, og radaren er alltid på. */
export interface Station {
  /** Fra 1 og oppover. 0 og nedover er de fremmede skipene når noe peiles. */
  id: number;
  side: 'ally' | 'enemy';
  position: Point;
  beam: number;
  /** De allierte er kjent fra start. De fientlige må finnes med radar eller en drone. */
  found: boolean;
  /** Når en fiendtlig stasjon sist så spilleren. */
  lastSaw: number | null;
}

const config = CONFIG.stations;

/** Stasjonene legges i faste soner, og et stykke unna depotene så tegnene ikke dekker hverandre. */
export function placeStations(source: RandomSource, depots: Point[]): Station[] {
  return config.zones.map(({ side, y, from, to }, i) => {
    let position: Point;
    do {
      position = {
        x: randomBetween(source, from, to),
        y: y + randomBetween(source, -config.spread, config.spread),
      };
    } while (depots.some((d) => distance(d, position) < config.depotGap));
    const beam = Math.floor(randomBetween(source, 0, 360));
    return { id: i + 1, side, position, beam, found: side === 'ally', lastSaw: null };
  });
}

/** Stasjonene spilleren vet om. Visningen skal bruke dette, aldri `stations`. */
export function knownStations(world: World): Station[] {
  return world.stations.filter((s) => s.found);
}

export function advanceStations(world: World, events: WorldEvent[]): void {
  for (const station of world.stations) {
    if (station.side === 'ally') share(world, station, events);
    else {
      watch(world, station, events);
      discover(world, station, events);
    }
    station.beam = normalizeCourse(station.beam + CONFIG.radar.degreesPerSecond);
  }
}

/** Målet strålen treffer akkurat nå, innenfor en avstand. */
function sweeps({ beam, position }: Station, target: Point, miles: number): boolean {
  return distance(position, target) <= miles && beamPasses(beam, 1, bearingTo(position, target));
}

/** En alliert stasjon sender ekkoene sine til spilleren. Den kjenner igjen sine egne og melder dem ikke. */
function share(world: World, station: Station, events: WorldEvent[]): void {
  const paint = (target: Point): boolean => {
    if (!sweeps(station, target, config.allyRange)) return false;
    addEcho(world, station.position, target, config.allyRange, true);
    return true;
  };
  for (const stranger of afloat(world)) if (paint(stranger.vessel.position)) reportContact(world, stranger, events);
  for (const threat of world.threats) if (paint(threat.position)) threat.echoed = true;
}

/** En fiendtlig stasjon kan høres, og sender det nærmeste skipet mot spilleren når den ser noe. */
function watch(world: World, station: Station, events: WorldEvent[]): void {
  for (const drone of world.hangar.out) {
    if (sweeps(station, drone.position, config.droneRange)) detectDrone(world, drone, station, events);
  }
  const here = world.vessel.position;
  if (!sweeps(station, here, CONFIG.radar.exposureRange)) return;
  const seen = distance(station.position, here) <= config.enemyRange;
  const listens = has(world, 'listening');
  if (listens) hear(world, station.id, station.position, events);
  if (!seen) return;
  const isNew = station.lastSaw === null || world.time - station.lastSaw > CONFIG.listening.silenceSeconds;
  station.lastSaw = world.time;
  // Uten lytting merker ikke skipet at det blir sett.
  if (isNew && listens) events.push({ type: 'tracked', course: world.bearings.at(-1)!.course });
  if (isNew) say(world, 'tracked', station);
  const [nearest] = afloat(world).sort(
    (a, b) => distance(a.vessel.position, here) - distance(b.vessel.position, here),
  );
  if (nearest) hunt(world, nearest, 'station', here);
}

/** En drone ser en stasjon. Skipet selv gjør det ikke, for fiendens posisjon kommer bare fra instrumentene. */
function discover(world: World, station: Station, events: WorldEvent[]): void {
  const isSeen = world.hangar.out.some((d) => distance(d.position, station.position) <= CONFIG.drones.sightRange);
  if (isSeen) uncover(station, events);
}

/** Setter stasjonen på kartet, hvis den ikke er der. */
export function uncover(station: Station, events: WorldEvent[]): void {
  if (station.found) return;
  station.found = true;
  events.push({ type: 'uncovered', position: station.position });
}
