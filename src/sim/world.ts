import { CONFIG } from './config';
import {
  bearingTo,
  distance,
  normalizeCourse,
  pointAlong,
  type Point,
} from './geometry';
import {
  createCodedStation,
  receiveCoded,
  say,
  type ChatterKind,
  type CodedStation,
  type Intercept,
} from './codes';
import { advanceDrones, type Hangar } from './drones';
import { advanceGuns, createGuns, type Battery, type Guns, type Salvo } from './guns';
import { watchHeat } from './infrared';
import type { Mark } from './marks';
import { advanceMissiles, type Launcher, type Missile } from './missiles';
import { advanceMission, createMission, isRescued, type Mission } from './mission';
import {
  beamPasses,
  createOwnRadar,
  sweepOwnRadar,
  type Echo,
  type OwnRadar,
  type Radar,
} from './radar';
import { createRadio, pickFrequency, receiveRadio, type Radio } from './radio';
import { random, randomBetween, randomNormal, type RandomSource } from './random';
import { advanceStations, placeStations, type Station } from './stations';
import { advanceThreats, returnFire, type Decoy, type Threat } from './threats';
import { FIRST_UPGRADE, has, install, LATER_UPGRADES, resupply, type Upgrade } from './upgrades';
import { advanceSecond, createVessel, orderCourse, orderSpeed, type Vessel } from './vessel';

/** Det spilleren vet om det fremmede skipet. */
export interface Track {
  /** Om skipet eller en drone har sett det. */
  seen: boolean;
  /** Når det sist var i synsfeltet til infrarødt. */
  lastHeat: number | null;
}

/** Et depot er kjent fra start, med stedet og det det gir. */
export interface Depot {
  position: Point;
  upgrade: Upgrade;
  visited: boolean;
}

/** Sporet som fikk det fremmede skipet til å jakte. */
export type Clue = 'station' | 'heard' | 'seen' | 'missile' | 'drone';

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
  /** Hvilken radar linja hører til. 0 er det fremmede skipet, og resten er stasjoner. */
  source: number;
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
  /** Systemene skipet har fått på depotene. */
  upgrades: Upgrade[];
  radar: OwnRadar;
  /** Det som lyser på radarskjermen, eldste først. */
  echoes: Echo[];
  /** Det som er merket på kartet, av spilleren eller radioen. */
  marks: Mark[];
  radio: Radio;
  /** Vinkelen er fra baugen til der sensoren peker. Positiv er styrbord. */
  infrared: { offset: number };
  mission: Mission;
  depots: Depot[];
  stations: Station[];
  stranger: Stranger;
  coded: CodedStation;
  /** Eldste først. Den nyeste fra hver radar oppdateres når den høres. */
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
  maxHull: number;
  /** Et skadet skip går saktere. */
  damaged: boolean;
  /** Satt når spillet er tapt: sporet som førte til at skipet ble tatt igjen, eller skutt ned. */
  defeat: Clue | 'shot' | null;
}

/** En fiende spilleren kan se på kartet. Visningen skal bruke dette, aldri `stranger`. */
export interface Sight {
  kind: 'vessel' | 'wreck';
  position: Point;
  heading: number;
}

export type WorldEvent =
  /** Skipet er ved et nytt depot, og har fått det depotet gir. */
  | { type: 'docked'; upgrade: Upgrade; repaired: boolean }
  | { type: 'sighted' }
  | { type: 'signal'; course: number }
  /** En fiendtlig radarstasjon har fått øye på spilleren. */
  | { type: 'tracked'; course: number }
  /** Skipet eller en drone ser en fiendtlig stasjon. */
  | { type: 'uncovered'; position: Point }
  /** En melding på operasjonsfrekvensen. Innholdet hentes fra `operationMessage()`. */
  | { type: 'message' }
  | { type: 'heat'; course: number }
  | { type: 'locked' }
  | { type: 'hit' }
  | { type: 'missed' }
  /** En salve er ferdig, med så mange treff. */
  | { type: 'salvo'; hits: number }
  /** En drone ser det fremmede skipet. */
  | { type: 'scouted'; position: Point }
  | { type: 'droneHome' }
  | { type: 'droneLost' }
  | { type: 'incoming'; course: number }
  | { type: 'evaded' }
  | { type: 'damaged' }
  /** En salve fra det fremmede skipet traff med så mange granater. */
  | { type: 'struck'; hits: number }
  | { type: 'shotDown' }
  /** En melding på frekvensen til fienden. */
  | { type: 'intercepted'; intercept: Intercept }
  /** Skipet eller en drone ser soldaten. */
  | { type: 'located'; position: Point }
  /** Skipet er ved soldaten, men flyr for fort. */
  | { type: 'tooFast' }
  | { type: 'aboard' }
  | { type: 'caught' };

export function createWorld(seed: number): World {
  const source = { rngState: seed | 0 };
  const vessel = createVessel({ ...CONFIG.mission.base });
  const depots = placeDepots(source, vessel.position);
  const stations = placeStations(source, depots.map((d) => d.position));
  const stranger = createStranger(source, depots, stations);
  const radio = createRadio(source);
  const coded = createCodedStation(source, [radio.operation]);
  const mission = createMission(
    source,
    { ...CONFIG.mission.base },
    stations.filter((s) => s.side === 'enemy').map((s) => s.position),
    pickFrequency(source, [radio.operation, coded.frequency]),
  );
  return {
    seed,
    rngState: source.rngState,
    time: 0,
    vessel,
    upgrades: [],
    radar: createOwnRadar(),
    echoes: [],
    marks: [],
    radio,
    infrared: { offset: 0 },
    mission,
    depots,
    stations,
    stranger,
    coded,
    bearings: [],
    launcher: {
      stock: 0,
      offset: 0,
      seekFrom: 10,
    },
    missiles: [],
    guns: createGuns(),
    salvos: [],
    hangar: {
      ready: 0,
      offset: 0,
      distance: CONFIG.drones.startDistance,
      out: [],
    },
    threats: [],
    decoys: { stock: CONFIG.threats.decoys, burning: [] },
    hull: CONFIG.hull.full,
    maxHull: CONFIG.hull.full,
    damaged: false,
    defeat: null,
  };
}

/**
 * Det første depotet ligger rett foran skipet. De andre ligger to og to videre nordover, ett på hver
 * side, så spilleren må velge hvilke omveier som er verdt det.
 */
function placeDepots(source: RandomSource, start: Point): Depot[] {
  const { firstMin, firstMax, firstSpread, bands, bandSpread, sideMin, sideMax } = CONFIG.depots;
  const first = pointAlong(
    start,
    randomBetween(source, -firstSpread, firstSpread),
    randomBetween(source, firstMin, firstMax),
  );
  const later = bands.flatMap((middle) =>
    [-1, 1].map((side) => ({
      x: side * randomBetween(source, sideMin, sideMax),
      y: middle + randomBetween(source, -bandSpread, bandSpread),
    })),
  );
  const upgrades = shuffle(source, LATER_UPGRADES);
  return [
    { position: first, upgrade: FIRST_UPGRADE, visited: false },
    ...later.map((position, i) => ({ position, upgrade: upgrades[i], visited: false })),
  ];
}

function shuffle<T>(source: RandomSource, items: readonly T[]): T[] {
  const left = [...items];
  return items.map(() => left.splice(Math.floor(random(source) * left.length), 1)[0]);
}

/** Det fremmede skipet begynner ved et av depotene midt på kartet, langt fra spilleren. */
function createStranger(source: RandomSource, depots: Depot[], stations: Station[]): Stranger {
  const middle = depots.filter((d) => Math.abs(d.position.y) < CONFIG.stranger.startWithin);
  const { position } = middle[Math.floor(random(source) * middle.length)];
  const target = patrolPoint(source, guarded(depots, stations));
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
    track: { seen: false, lastHeat: null },
  };
}

/** Stedene det fremmede skipet vokter: depotene etter det første, og sine egne radarstasjoner. */
function guarded(depots: Depot[], stations: Station[]): Point[] {
  return [...depots.slice(1), ...stations.filter((s) => s.side === 'enemy')].map((p) => p.position);
}

function patrolPoint(source: RandomSource, places: Point[]): Point {
  const position = places[Math.floor(random(source) * places.length)];
  const course = randomBetween(source, 0, 360);
  return pointAlong(position, course, randomBetween(source, 0, CONFIG.stranger.patrolRadius));
}

/** Det vokter veien foran spilleren: nordover til soldaten er om bord, og så sørover. */
function nextPatrol(world: World): Point {
  const { depots, stations, vessel, mission } = world;
  const all = guarded(depots, stations);
  const ahead = all.filter(({ y }) => (mission.aboardAt === null ? y < vessel.position.y : y > vessel.position.y));
  return patrolPoint(world, ahead.length > 0 ? ahead : all);
}

/** Et vrak blir stående på kartet. Et skip vises bare mens skipet eller en drone ser det. */
export function sights({ stranger, vessel, hangar }: World): Sight[] {
  const { position, heading } = stranger.vessel;
  const inSight =
    distance(vessel.position, position) <= CONFIG.stranger.sightRange ||
    hangar.out.some((d) => distance(d.position, position) <= CONFIG.drones.sightRange);
  if (!stranger.track.seen || (!stranger.destroyed && !inSight)) return [];
  return [{ kind: stranger.destroyed ? 'wreck' : 'vessel', position, heading }];
}

/** Om kartet er vunnet eller tapt. Da står spillet stille. */
export function isOver(world: World): boolean {
  return world.defeat !== null || isRescued(world);
}

/** Flytter spillet ett sekund fram. Endrer `world` og returnerer det som skjedde. */
export function advanceWorld(world: World): WorldEvent[] {
  const events: WorldEvent[] = [];
  if (isOver(world)) return events;
  world.time += 1;
  advanceSecond(world.vessel);
  advanceStranger(world);
  advanceMissiles(world, events);
  advanceDrones(world, events);
  advanceThreats(world, events);
  if (world.defeat) return events;
  advanceMission(world, events);
  sweepOwnRadar(world);
  sweepStrangerRadar(world, events);
  advanceStations(world, events);
  receiveRadio(world, events);
  receiveCoded(world, events);
  watchHeat(world, events);
  lookOut(world, events);
  advanceGuns(world, events);
  world.bearings = world.bearings.filter(
    (b) => world.time - b.time <= CONFIG.listening.keepSeconds,
  );
  return events;
}

function advanceStranger(world: World): void {
  const { stranger } = world;
  if (stranger.destroyed) return;
  const { vessel, radar } = stranger;
  const config = CONFIG.stranger;

  const arrived = distance(vessel.position, stranger.target) < 0.5;
  if (stranger.hunt && (arrived || world.time - stranger.hunt.time > config.memorySeconds)) {
    stranger.hunt = null;
    stranger.target = nextPatrol(world);
    say(world, 'lost', vessel.position);
    stranger.radarSwitch = world.time + config.radarOnSeconds;
  } else if (arrived) {
    stranger.target = nextPatrol(world);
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
  const { stranger } = world;
  if (stranger.destroyed || !stranger.radar.on) return;
  const here = world.vessel.position;
  const there = stranger.vessel.position;
  const miles = distance(here, there);
  if (beamPasses(stranger.radar.beam, 1, bearingTo(there, here)) && miles <= CONFIG.radar.exposureRange) {
    if (has(world, 'listening')) hear(world, 0, there, events);
    if (miles <= CONFIG.stranger.radarRange) {
      hunt(world, 'seen', here);
      returnFire(world, 'seen', bearingTo(there, here));
    }
  }
  stranger.radar.beam = normalizeCourse(stranger.radar.beam + CONFIG.radar.degreesPerSecond);
}

/** Peiler en radar. Den nyeste linja til hver radar oppdateres, og med jevne mellomrom blir én stående. */
export function hear(world: World, source: number, there: Point, events: WorldEvent[]): void {
  const { vessel, time } = world;
  const { logSeconds, silenceSeconds } = CONFIG.listening;
  const origin = vessel.position;
  const bearing = { source, origin, course: measureBearing(world, origin, there), time };
  const [last, previous] = world.bearings.filter((b) => b.source === source).reverse();
  if (!last || time - last.time > silenceSeconds) events.push({ type: 'signal', course: bearing.course });
  if (previous && last.time - previous.time < logSeconds) {
    world.bearings = world.bearings.filter((b) => b !== last);
  }
  world.bearings.push(bearing);
}

export function measureBearing(world: World, from: Point, to: Point): number {
  const { errorSd, errorMax } = CONFIG.listening;
  const error = Math.max(-errorMax, Math.min(errorMax, randomNormal(world) * errorSd));
  return normalizeCourse(bearingTo(from, to) + error);
}

/** Det mannskapet sier på radioen når de får et nytt slags spor. */
const REACTIONS: Record<Clue, ChatterKind> = {
  station: 'respond',
  heard: 'heard',
  seen: 'spotted',
  missile: 'seeker',
  drone: 'drone',
};

export function hunt(world: World, clue: Clue, target: Point): void {
  const { stranger } = world;
  // Å se spilleren er det beste sporet, så et ferskt syn går foran alt annet.
  const fresh = stranger.hunt?.clue === 'seen' && world.time - stranger.hunt.time < 240;
  if (clue !== 'seen' && fresh) return;
  if (stranger.hunt?.clue !== clue) say(world, REACTIONS[clue], stranger.vessel.position);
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
  stranger.track.seen = true;
  stranger.destroyed = true;
  stranger.hunt = null;
}

function lookOut(world: World, events: WorldEvent[]): void {
  const here = world.vessel.position;
  for (const depot of world.depots) {
    if (depot.visited || distance(here, depot.position) > CONFIG.depots.dockRange) continue;
    depot.visited = true;
    // Bare et nytt depot reparerer, så det ikke går an å ligge ved et gammelt under ild.
    const repaired = resupply(world);
    install(world, depot.upgrade);
    events.push({ type: 'docked', upgrade: depot.upgrade, repaired });
  }

  const { stranger } = world;
  const miles = distance(here, stranger.vessel.position);
  if (stranger.destroyed || miles > CONFIG.stranger.sightRange) return;
  if (!stranger.track.seen) {
    stranger.track.seen = true;
    events.push({ type: 'sighted' });
  }
  hunt(world, 'seen', here);
  if (miles <= CONFIG.stranger.catchRange && !isRescued(world)) {
    world.defeat = stranger.hunt!.startedBy;
    events.push({ type: 'caught' });
  }
}
