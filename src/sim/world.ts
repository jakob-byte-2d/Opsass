import { CONFIG } from './config';
import {
  bearingTo,
  distance,
  normalizeCourse,
  pointAlong,
  turnBetween,
  type Point,
} from './geometry';
import { addKey, createCodedStation, receiveCoded, type CodedStation } from './codes';
import { advanceDrones, type Hangar } from './drones';
import { burnFuel, fuelShare, refuel } from './fuel';
import { watchHeat } from './infrared';
import { advanceJammer, isJammed, type Jammer } from './jammer';
import { advanceMissiles, type Launcher, type Missile } from './missiles';
import { createStations, receiveRadio, type Station } from './radio';
import { random, randomBetween, randomNormal, type RandomSource } from './random';
import { advanceThreats, returnFire, type Decoy, type Threat } from './threats';
import { advanceSecond, createVessel, orderCourse, orderSpeed, type Vessel } from './vessel';

/** Påfyll varsles bare når tanken var merkbart brukt. */
const REFUEL_NOTICE = 0.95;

/** Det spilleren vet om noe på kartet. */
export interface Track {
  /** Nummeret spilleren kjenner det under. Null til det er oppdaget. */
  number: number | null;
  /** Om skipet har vært nær nok til å se hva det er. */
  identified: boolean;
  /** Når radaren sist fikk ekko. */
  lastEcho: number | null;
  /** Når og hvor det sist ble sett, med radar eller øyne. */
  lastSeen: number;
  /** Når det sist var i synsfeltet til infrarødt. */
  lastHeat: number | null;
  position: Point;
}

export interface Depot {
  position: Point;
  station: Station;
  /** Om skipet har vært der. En drone kan bare se at det er et depot. */
  found: boolean;
  track: Track;
}

export interface Radar {
  on: boolean;
  /** Retningen strålen peker, i grader fra nord. */
  beam: number;
}

/** Sporet som fikk det fremmede skipet til å jakte. */
export type Clue = 'heard' | 'seen' | 'missile' | 'drone' | 'jammer';

export interface Stranger {
  vessel: Vessel;
  radar: Radar;
  target: Point;
  /** Når radaren slås av eller på neste gang under patrulje. */
  radarSwitch: number;
  /** Null under patrulje. */
  hunt: { clue: Clue; time: number; startedBy: Clue; since: number } | null;
  /** Missiler som er igjen, og når neste er klart. */
  stock: number;
  reloadedAt: number;
  destroyed: boolean;
  track: Track;
}

/** Retningen til en fremmed radar, målt der skipet var da. */
export interface Bearing {
  origin: Point;
  course: number;
  time: number;
}

/** Bare data, så hele spillet kan lagres som JSON. */
export interface World {
  seed: number;
  rngState: number;
  /** Sekunder siden start. */
  time: number;
  vessel: Vessel;
  /** Drivstoff igjen, opptil `CONFIG.fuel.capacity`. */
  fuel: number;
  radar: Radar;
  jammer: Jammer;
  radio: { frequency: number };
  /** Retningen sensoren peker, i grader fra nord. */
  infrared: { course: number };
  depots: Depot[];
  stranger: Stranger;
  coded: CodedStation;
  /** Eldste først. Den siste oppdateres hver gang radaren høres. */
  bearings: Bearing[];
  launcher: Launcher;
  missiles: Missile[];
  hangar: Hangar;
  threats: Threat[];
  decoys: { stock: number; burning: Decoy[] };
  damaged: boolean;
  /** Satt når spillet er tapt: sporet som førte til at skipet ble tatt igjen, eller en annen grunn. */
  defeat: Clue | 'shot' | 'fuel' | null;
}

/** Visningen skal bruke dette, aldri `depots` eller `stranger`. */
export interface Contact {
  number: number;
  kind: 'unknown' | 'depot' | 'vessel' | 'wreck';
  /** Et depot som bare er sett av en drone, er ikke besøkt. */
  visited: boolean;
  position: Point;
  lastEcho: number | null;
  lastSeen: number;
}

export type WorldEvent =
  | { type: 'contact'; number: number }
  | { type: 'discovered'; number: number; remaining: number }
  | { type: 'sighted'; number: number }
  | { type: 'signal'; course: number }
  | { type: 'message'; frequency: number; column: number | null; row: number | null }
  | { type: 'heat'; course: number }
  | { type: 'locked' }
  | { type: 'hit' }
  | { type: 'missed' }
  | { type: 'scouted'; number: number; kind: 'depot' | 'vessel' }
  | { type: 'droneHome' }
  | { type: 'droneLost' }
  | { type: 'incoming'; course: number }
  | { type: 'evaded' }
  | { type: 'damaged' }
  | { type: 'repaired' }
  | { type: 'shotDown' }
  | { type: 'lowFuel' }
  | { type: 'outOfFuel' }
  | { type: 'refueled' }
  | { type: 'jammerEmpty' }
  /** En kodet melding. Innholdet hentes fra `intercept()`. */
  | { type: 'intercepted' }
  | { type: 'caught' };

export function createWorld(seed: number): World {
  const source = { rngState: seed | 0 };
  const vessel = createVessel();
  const places = placeDepots(source, vessel.position);
  const stranger = createStranger(source, vessel.position, places);
  const stations = createStations(source, places.length);
  const coded = createCodedStation(
    source,
    stations.map((s) => s.frequency),
  );
  const depots = places.map((position, i) => ({
    position,
    station: stations[i],
    found: false,
    track: unknownTrack(position),
  }));
  return {
    seed,
    rngState: source.rngState,
    time: 0,
    vessel,
    fuel: CONFIG.fuel.capacity,
    radar: { on: false, beam: 0 },
    jammer: { on: false, charge: 1 },
    radio: { frequency: CONFIG.radio.minFrequency },
    infrared: { course: 0 },
    depots,
    stranger,
    coded,
    bearings: [],
    launcher: {
      stock: CONFIG.missiles.startStock,
      course: 0,
      seekFrom: 10,
    },
    missiles: [],
    hangar: { ready: CONFIG.drones.count, course: 0, distance: 10, out: [] },
    threats: [],
    decoys: { stock: CONFIG.threats.decoys, burning: [] },
    damaged: false,
    defeat: null,
  };
}

function unknownTrack(position: Point): Track {
  return { number: null, identified: false, lastEcho: null, lastSeen: 0, lastHeat: null, position };
}

/** Hvert depot ligger så nær det forrige at en kort tur er nok til å få det på radaren. */
function placeDepots(source: RandomSource, start: Point): Point[] {
  const { count, minStep, maxStep, minSeparation } = CONFIG.depots;
  const chain = [start];
  while (chain.length <= count) {
    const candidate = pointAlong(
      chain[chain.length - 1],
      randomBetween(source, 0, 360),
      randomBetween(source, minStep, maxStep),
    );
    // Fra start skal alt være utenfor radaren. Et punkt rett bort fra kjeden passer alltid.
    const clearOfStart = distance(start, candidate) >= minStep;
    if (clearOfStart && chain.every((p) => distance(p, candidate) >= minSeparation)) {
      chain.push(candidate);
    }
  }
  return chain.slice(1);
}

/** Det fremmede skipet begynner bak det fjerneste depotet, sett fra spilleren. */
function createStranger(source: RandomSource, start: Point, depots: Point[]): Stranger {
  const farthest = depots.reduce((a, b) =>
    distance(start, b) > distance(start, a) ? b : a,
  );
  const position = pointAlong(farthest, bearingTo(start, farthest), CONFIG.stranger.startBeyond);
  const target = patrolPoint(source, depots);
  const heading = bearingTo(position, target);
  const speed = CONFIG.stranger.patrolSpeed;
  return {
    vessel: {
      ...createVessel(),
      position,
      heading,
      orderedCourse: heading,
      speed,
      orderedSpeed: speed,
    },
    radar: { on: true, beam: 0 },
    target,
    radarSwitch: CONFIG.stranger.radarOnSeconds,
    hunt: null,
    stock: CONFIG.threats.stock,
    reloadedAt: 0,
    destroyed: false,
    track: unknownTrack(position),
  };
}

function patrolPoint(source: RandomSource, depots: Point[]): Point {
  const depot = depots[Math.floor(random(source) * depots.length)];
  const course = randomBetween(source, 0, 360);
  return pointAlong(depot, course, randomBetween(source, 0, CONFIG.stranger.patrolRadius));
}

export function setRadar(world: World, on: boolean): void {
  world.radar.on = on;
}

export function contacts(world: World): Contact[] {
  const known = (track: Track, kind: Contact['kind'], visited = false): Contact[] =>
    track.number === null
      ? []
      : [
          {
            number: track.number,
            kind: track.identified ? kind : 'unknown',
            visited,
            position: track.position,
            lastEcho: track.lastEcho,
            lastSeen: track.lastSeen,
          },
        ];
  return [
    ...world.depots.flatMap((d) => known(d.track, 'depot', d.found)),
    ...known(world.stranger.track, world.stranger.destroyed ? 'wreck' : 'vessel'),
  ].sort((a, b) => a.number - b.number);
}

export function allDepotsFound(world: World): boolean {
  return world.depots.every((d) => d.found);
}

/** Flytter spillet ett sekund fram. Endrer `world` og returnerer det som skjedde. */
export function advanceWorld(world: World): WorldEvent[] {
  const events: WorldEvent[] = [];
  if (world.defeat) return events;
  world.time += 1;
  advanceSecond(world.vessel);
  burnFuel(world, events);
  if (world.defeat) return events;
  advanceStranger(world);
  advanceJammer(world, events);
  advanceMissiles(world, events);
  advanceDrones(world, events);
  advanceThreats(world, events);
  if (world.defeat) return events;
  sweepOwnRadar(world, events);
  sweepStrangerRadar(world, events);
  receiveRadio(world, events);
  receiveCoded(world, events);
  watchHeat(world, events);
  lookOut(world, events);
  world.bearings = world.bearings.filter(
    (b) => world.time - b.time <= CONFIG.listening.keepSeconds,
  );
  return events;
}

function advanceStranger(world: World): void {
  const depots = world.depots.map((d) => d.position);
  const { stranger } = world;
  if (stranger.destroyed) return;
  const { vessel, radar } = stranger;
  const config = CONFIG.stranger;

  const arrived = distance(vessel.position, stranger.target) < 0.5;
  if (stranger.hunt && (arrived || world.time - stranger.hunt.time > config.memorySeconds)) {
    stranger.hunt = null;
    stranger.target = patrolPoint(world, depots);
    stranger.radarSwitch = world.time + config.radarOnSeconds;
  } else if (arrived) {
    stranger.target = patrolPoint(world, depots);
  }

  if (stranger.hunt) {
    // Under jakt er radaren alltid på, så spilleren kan høre at det kommer.
    radar.on = true;
  } else if (world.time >= stranger.radarSwitch) {
    radar.on = !radar.on;
    stranger.radarSwitch =
      world.time + (radar.on ? config.radarOnSeconds : config.radarOffSeconds);
  }

  orderCourse(vessel, bearingTo(vessel.position, stranger.target));
  orderSpeed(vessel, stranger.hunt ? config.huntSpeed : config.patrolSpeed);
  advanceSecond(vessel);
}

/** Dreier strålen ett steg og sier om den passerte `target`. */
function beamPasses(radar: Radar, from: Point, target: Point): boolean {
  const ahead = turnBetween(radar.beam, bearingTo(from, target));
  return ahead >= 0 && ahead < CONFIG.radar.degreesPerSecond;
}

function turnBeam(radar: Radar): void {
  radar.beam = normalizeCourse(radar.beam + CONFIG.radar.degreesPerSecond);
}

function sweepOwnRadar(world: World, events: WorldEvent[]): void {
  const { radar, stranger, jammer } = world;
  if (!radar.on) return;
  const here = world.vessel.position;
  const echoes = [
    ...world.depots.map((d) => ({ track: d.track, position: d.position })),
    ...(stranger.destroyed
      ? []
      : [{ track: stranger.track, position: stranger.vessel.position }]),
  ];
  for (const { track, position } of echoes) {
    // Jammeren overdøver skipets egen radar også, men den kan fortsatt høres.
    if (jammer.on) break;
    if (!beamPasses(radar, here, position)) continue;
    if (distance(here, position) > CONFIG.radar.range) continue;
    track.lastEcho = world.time;
    if (see(world, track, position)) events.push({ type: 'contact', number: track.number! });
  }
  const there = stranger.vessel.position;
  const audible = distance(here, there) <= CONFIG.radar.exposureRange;
  if (!stranger.destroyed && beamPasses(radar, here, there) && audible) {
    const course = measureBearing(world, there, here);
    hunt(world, 'heard', pointAlong(there, course, CONFIG.stranger.chaseBearing));
    returnFire(world, 'heard', course);
  }
  turnBeam(radar);
}

function sweepStrangerRadar(world: World, events: WorldEvent[]): void {
  const { stranger, bearings } = world;
  if (stranger.destroyed || !stranger.radar.on) return;
  const here = world.vessel.position;
  const there = stranger.vessel.position;
  const miles = distance(here, there);
  if (beamPasses(stranger.radar, there, here) && miles <= CONFIG.radar.exposureRange) {
    const { logSeconds, silenceSeconds } = CONFIG.listening;
    const bearing = { origin: here, course: measureBearing(world, here, there), time: world.time };
    const [previous, last] = [bearings.at(-2), bearings.at(-1)];
    if (!last || world.time - last.time > silenceSeconds) {
      events.push({ type: 'signal', course: bearing.course });
    }
    if (previous && last && last.time - previous.time < logSeconds) bearings.pop();
    bearings.push(bearing);
    if (miles <= CONFIG.stranger.radarRange && !isJammed(world, there)) {
      hunt(world, 'seen', here);
      returnFire(world, 'seen', bearingTo(there, here));
    }
  }
  turnBeam(stranger.radar);
}

export function measureBearing(world: World, from: Point, to: Point): number {
  const { errorSd, errorMax } = CONFIG.listening;
  const error = Math.max(-errorMax, Math.min(errorMax, randomNormal(world) * errorSd));
  return normalizeCourse(bearingTo(from, to) + error);
}

export function hunt(world: World, clue: Clue, target: Point): void {
  const { stranger } = world;
  // Å se spilleren er det beste sporet, så et ferskt syn går foran alt annet.
  const fresh = stranger.hunt?.clue === 'seen' && world.time - stranger.hunt.time < 240;
  if (clue !== 'seen' && fresh) return;
  stranger.hunt = {
    clue,
    time: world.time,
    startedBy: stranger.hunt?.startedBy ?? clue,
    since: stranger.hunt?.since ?? world.time,
  };
  stranger.target = target;
}

/** Første treff skader skipet, og det neste skyter det ned. Et depot kan reparere. */
export function damageVessel(world: World, events: WorldEvent[]): void {
  // Et vunnet kart kan ikke tapes.
  if (allDepotsFound(world)) return;
  if (world.damaged) {
    world.defeat = 'shot';
    events.push({ type: 'shotDown' });
    return;
  }
  world.damaged = true;
  world.vessel.maxSpeed = CONFIG.threats.damagedSpeed;
  orderSpeed(world.vessel, world.vessel.orderedSpeed);
  events.push({ type: 'damaged' });
}

/** Vraket blir stående som kontakt, så spilleren ser hvor det skjedde. */
export function destroyStranger(world: World): void {
  const { stranger } = world;
  see(world, stranger.track, stranger.vessel.position);
  stranger.track.identified = true;
  stranger.destroyed = true;
  stranger.hunt = null;
}

function lookOut(world: World, events: WorldEvent[]): void {
  const here = world.vessel.position;
  for (const depot of world.depots) {
    const { position, track } = depot;
    if (distance(here, position) > CONFIG.depots.sightRange) continue;
    if (!depot.found) {
      see(world, track, position);
      track.identified = true;
      depot.found = true;
      world.launcher.stock += CONFIG.missiles.depotStock;
      addKey(world);
      const remaining = world.depots.filter((d) => !d.found).length;
      events.push({ type: 'discovered', number: track.number!, remaining });
    } else if (fuelShare(world) < REFUEL_NOTICE) events.push({ type: 'refueled' });
    refuel(world);
    if (world.damaged) {
      world.damaged = false;
      world.vessel.maxSpeed = CONFIG.fullSpeed;
      events.push({ type: 'repaired' });
    }
  }

  const { stranger } = world;
  const there = stranger.vessel.position;
  const miles = distance(here, there);
  if (stranger.destroyed || miles > CONFIG.stranger.sightRange) return;
  see(world, stranger.track, there);
  if (!stranger.track.identified) {
    stranger.track.identified = true;
    events.push({ type: 'sighted', number: stranger.track.number! });
  }
  hunt(world, 'seen', here);
  // Har spilleren alt funnet alle depotene, er kartet vunnet.
  if (miles <= CONFIG.stranger.catchRange && !allDepotsFound(world)) {
    world.defeat = stranger.hunt!.startedBy;
    events.push({ type: 'caught' });
  }
}

/** Oppdaterer det spilleren vet, og sier om dette er første gang. Numre deles ut i rekkefølge. */
export function see(world: World, track: Track, position: Point): boolean {
  track.position = position;
  track.lastSeen = world.time;
  if (track.number !== null) return false;
  track.number = contacts(world).length + 1;
  return true;
}
