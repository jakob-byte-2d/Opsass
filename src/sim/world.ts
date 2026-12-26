import { CONFIG } from './config';
import {
  bearingTo,
  distance,
  normalizeCourse,
  pointAlong,
  type Point,
} from './geometry';
import { addKey, createCodedStation, receiveCoded, type CodedStation } from './codes';
import { advanceDrones, type Hangar } from './drones';
import { advanceGuns, createGuns, type Battery, type Guns, type Salvo } from './guns';
import { watchHeat } from './infrared';
import { advanceJammer, isJammed, type Jammer } from './jammer';
import { clearSeenMarks, type Mark } from './marks';
import { advanceMissiles, type Launcher, type Missile } from './missiles';
import {
  beamPasses,
  createOwnRadar,
  sweepOwnRadar,
  type Echo,
  type OwnRadar,
  type Radar,
} from './radar';
import { createRadio, receiveRadio, type Briefing, type Radio } from './radio';
import { random, randomBetween, randomNormal, type RandomSource } from './random';
import { advanceThreats, returnFire, type Decoy, type Threat } from './threats';
import { advanceSecond, createVessel, orderCourse, orderSpeed, type Vessel } from './vessel';

/** Det spilleren vet om noe på kartet. */
export interface Track {
  /** Nummeret spilleren kjenner det under. Null til skipet eller en drone har sett det. */
  number: number | null;
  /** Når det sist var i synsfeltet til infrarødt. */
  lastHeat: number | null;
}

export interface Depot {
  position: Point;
  briefing: Briefing;
  /** Om skipet har vært der. En drone kan bare se at det er et depot. */
  found: boolean;
  track: Track;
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
  /** Granater det fortsatt tåler. */
  hull: number;
  guns: Battery;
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
  radar: OwnRadar;
  /** Det som lyser på radarskjermen, eldste først. */
  echoes: Echo[];
  jammer: Jammer;
  /** Det som er merket på kartet, av spilleren eller radioen. */
  marks: Mark[];
  radio: Radio;
  /** Vinkelen er fra baugen til der sensoren peker. Positiv er styrbord. */
  infrared: { offset: number };
  depots: Depot[];
  stranger: Stranger;
  coded: CodedStation;
  /** Eldste først. Den siste oppdateres hver gang radaren høres. */
  bearings: Bearing[];
  launcher: Launcher;
  missiles: Missile[];
  guns: Guns;
  /** Granater i luften fra begge skipene. */
  salvos: Salvo[];
  hangar: Hangar;
  threats: Threat[];
  decoys: { stock: number; burning: Decoy[] };
  /** Det skroget fortsatt tåler. */
  hull: number;
  /** Et skadet skip går saktere. */
  damaged: boolean;
  /** Satt når spillet er tapt: sporet som førte til at skipet ble tatt igjen, eller skutt ned. */
  defeat: Clue | 'shot' | null;
}

/** Noe spilleren kan se på kartet. Visningen skal bruke dette, aldri `depots` eller `stranger`. */
export interface Sight {
  number: number;
  kind: 'depot' | 'vessel' | 'wreck';
  position: Point;
  heading: number;
  /** Et depot som bare er sett av en drone, er ikke besøkt. */
  visited: boolean;
}

export type WorldEvent =
  | { type: 'discovered'; number: number; remaining: number }
  | { type: 'sighted'; number: number }
  | { type: 'signal'; course: number }
  /** En melding på operasjonsfrekvensen. Innholdet hentes fra `operationMessage()`. */
  | { type: 'message' }
  | { type: 'heat'; course: number }
  | { type: 'locked' }
  | { type: 'hit' }
  | { type: 'missed' }
  /** En salve er ferdig, med så mange treff. */
  | { type: 'salvo'; hits: number }
  | { type: 'scouted'; number: number; kind: 'depot' | 'vessel' }
  | { type: 'droneHome' }
  | { type: 'droneLost' }
  | { type: 'incoming'; course: number }
  | { type: 'evaded' }
  | { type: 'damaged' }
  /** En salve fra det fremmede skipet traff med så mange granater. */
  | { type: 'struck'; hits: number }
  | { type: 'repaired' }
  | { type: 'shotDown' }
  | { type: 'jammerEmpty' }
  /** En kodet melding. Innholdet hentes fra `intercept()`. */
  | { type: 'intercepted' }
  | { type: 'caught' };

export function createWorld(seed: number): World {
  const source = { rngState: seed | 0 };
  const vessel = createVessel();
  const places = placeDepots(source, vessel.position);
  const stranger = createStranger(source, vessel.position, places);
  const radio = createRadio(source);
  const coded = createCodedStation(source, [radio.operation]);
  const depots = places.map((position) => ({
    position,
    briefing: { column: false, row: false },
    found: false,
    track: unknownTrack(),
  }));
  return {
    seed,
    rngState: source.rngState,
    time: 0,
    vessel,
    radar: createOwnRadar(),
    echoes: [],
    marks: [],
    jammer: { on: false, charge: 1 },
    radio,
    infrared: { offset: 0 },
    depots,
    stranger,
    coded,
    bearings: [],
    launcher: {
      stock: CONFIG.missiles.startStock,
      offset: 0,
      seekFrom: 10,
    },
    missiles: [],
    guns: createGuns(),
    salvos: [],
    hangar: {
      ready: CONFIG.drones.count,
      offset: 0,
      distance: CONFIG.drones.startDistance,
      out: [],
    },
    threats: [],
    decoys: { stock: CONFIG.threats.decoys, burning: [] },
    hull: CONFIG.hull.full,
    damaged: false,
    defeat: null,
  };
}

function unknownTrack(): Track {
  return { number: null, lastHeat: null };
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
    hull: CONFIG.stranger.hull,
    guns: { stock: CONFIG.stranger.salvos, readyAt: 0 },
    destroyed: false,
    track: unknownTrack(),
  };
}

function patrolPoint(source: RandomSource, depots: Point[]): Point {
  const depot = depots[Math.floor(random(source) * depots.length)];
  const course = randomBetween(source, 0, 360);
  return pointAlong(depot, course, randomBetween(source, 0, CONFIG.stranger.patrolRadius));
}

/** Depoter og vrak blir stående på kartet. Et skip vises bare mens skipet eller en drone ser det. */
export function sights(world: World): Sight[] {
  const { stranger, vessel, hangar } = world;
  const seen: Sight[] = world.depots.flatMap(({ track, position, found }) =>
    track.number === null
      ? []
      : [{ number: track.number, kind: 'depot', position, heading: 0, visited: found }],
  );
  const { position, heading } = stranger.vessel;
  const inSight =
    distance(vessel.position, position) <= CONFIG.stranger.sightRange ||
    hangar.out.some((d) => distance(d.position, position) <= CONFIG.drones.sightRange);
  const { number } = stranger.track;
  if (number !== null && (stranger.destroyed || inSight)) {
    const kind = stranger.destroyed ? 'wreck' : 'vessel';
    seen.push({ number, kind, position, heading, visited: false });
  }
  return seen;
}

/** Det dronene har funnet, og som skipet ikke har vært ved ennå. */
export function scouted(world: World): Sight[] {
  return sights(world).filter((s) => !s.visited && s.kind !== 'wreck');
}

export function allDepotsFound(world: World): boolean {
  return world.depots.every((d) => d.found);
}

/** Om kartet er vunnet eller tapt. Da står spillet stille. */
export function isOver(world: World): boolean {
  return world.defeat !== null || allDepotsFound(world);
}

/** Flytter spillet ett sekund fram. Endrer `world` og returnerer det som skjedde. */
export function advanceWorld(world: World): WorldEvent[] {
  const events: WorldEvent[] = [];
  if (isOver(world)) return events;
  world.time += 1;
  advanceSecond(world.vessel);
  advanceStranger(world);
  advanceJammer(world, events);
  advanceMissiles(world, events);
  advanceDrones(world, events);
  advanceThreats(world, events);
  if (world.defeat) return events;
  sweepOwnRadar(world);
  sweepStrangerRadar(world, events);
  receiveRadio(world, events);
  receiveCoded(world, events);
  watchHeat(world, events);
  lookOut(world, events);
  clearSeenMarks(world);
  advanceGuns(world, events);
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

function sweepStrangerRadar(world: World, events: WorldEvent[]): void {
  const { stranger, bearings } = world;
  if (stranger.destroyed || !stranger.radar.on) return;
  const here = world.vessel.position;
  const there = stranger.vessel.position;
  const miles = distance(here, there);
  if (beamPasses(stranger.radar.beam, 1, bearingTo(there, here)) && miles <= CONFIG.radar.exposureRange) {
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
  stranger.radar.beam = normalizeCourse(stranger.radar.beam + CONFIG.radar.degreesPerSecond);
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

/** Tar `points` av skroget. Er det halve borte, går skipet saktere, og uten skrog er det skutt ned. */
export function damageVessel(world: World, points: number, events: WorldEvent[]): void {
  // Et vunnet kart kan ikke tapes.
  if (points === 0 || isOver(world)) return;
  world.hull = Math.max(0, world.hull - points);
  if (world.hull === 0) {
    world.defeat = 'shot';
    events.push({ type: 'shotDown' });
    return;
  }
  if (world.damaged || world.hull > CONFIG.hull.damagedAt) return;
  world.damaged = true;
  world.vessel.maxSpeed = CONFIG.threats.damagedSpeed;
  orderSpeed(world.vessel, world.vessel.orderedSpeed);
  events.push({ type: 'damaged' });
}

/** Vraket blir stående som kontakt, så spilleren ser hvor det skjedde. */
export function destroyStranger(world: World): void {
  const { stranger } = world;
  see(world, stranger.track);
  stranger.destroyed = true;
  stranger.hunt = null;
}

function lookOut(world: World, events: WorldEvent[]): void {
  const here = world.vessel.position;
  for (const depot of world.depots) {
    const { position, track } = depot;
    if (distance(here, position) > CONFIG.depots.sightRange) continue;
    if (!depot.found) {
      see(world, track);
      depot.found = true;
      world.launcher.stock += CONFIG.missiles.depotStock;
      world.guns.stock += CONFIG.guns.depotStock;
      addKey(world);
      const remaining = world.depots.filter((d) => !d.found).length;
      events.push({ type: 'discovered', number: track.number!, remaining });
      // Bare et nytt depot reparerer, så det ikke går an å ligge ved et gammelt under ild.
      if (world.hull < CONFIG.hull.full) {
        world.hull = CONFIG.hull.full;
        world.damaged = false;
        world.vessel.maxSpeed = CONFIG.fullSpeed;
        events.push({ type: 'repaired' });
      }
    }
  }

  const { stranger } = world;
  const there = stranger.vessel.position;
  const miles = distance(here, there);
  if (stranger.destroyed || miles > CONFIG.stranger.sightRange) return;
  if (see(world, stranger.track)) {
    events.push({ type: 'sighted', number: stranger.track.number! });
  }
  hunt(world, 'seen', here);
  // Har spilleren alt funnet alle depotene, er kartet vunnet.
  if (miles <= CONFIG.stranger.catchRange && !allDepotsFound(world)) {
    world.defeat = stranger.hunt!.startedBy;
    events.push({ type: 'caught' });
  }
}

/** Gir det som er sett et nummer, og sier om dette er første gang. */
export function see(world: World, track: Track): boolean {
  if (track.number !== null) return false;
  const tracks = [...world.depots.map((d) => d.track), world.stranger.track];
  track.number = tracks.filter((t) => t.number !== null).length + 1;
  return true;
}
