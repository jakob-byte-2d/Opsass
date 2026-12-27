import { CONFIG } from './config';
import { bearingTo, distance, normalizeCourse, pointAlong, turnBetween, type Point } from './geometry';
import { cellOf, type Cell } from './grid';
import { randomNormal } from './random';
import { uncover } from './stations';
import { returnFire } from './threats';
import { has } from './upgrades';
import { courseAt, offsetTo } from './vessel';
import { afloat, hunt, measureBearing, type Stranger, type World, type WorldEvent } from './world';

export interface Radar {
  on: boolean;
  /** Retningen strålen peker, i grader fra nord. */
  beam: number;
}

/** Radaren til spilleren har mer å stille på. */
export interface OwnRadar extends Radar {
  /** Valgt rekkevidde i nautiske mil. Lenger gjør at radaren også høres lenger unna. */
  reach: number;
  /**
   * Med sektor går strålen fram og tilbake i stedet for rundt hele horisonten. Midten av sektoren
   * ligger `offset` grader fra baugen, og positiv er styrbord.
   */
  sector: { on: boolean; offset: number };
  /** 1 med klokka og -1 mot. */
  direction: 1 | -1;
}

/** Et lysende punkt på skjermen. Målt fra skipet da det kom. */
export interface Echo {
  /** Der radaren var da ekkoet kom. */
  origin: Point;
  course: number;
  miles: number;
  time: number;
  /** Om det kom fra en alliert stasjon, og ikke fra radaren om bord. */
  shared: boolean;
}

/** Et fremmed skip en radar har plukket opp. */
export interface Contact {
  time: number;
  cell: Cell;
}

const config = CONFIG.radar;

export function createOwnRadar(): OwnRadar {
  return {
    on: false,
    beam: 0,
    reach: config.startReach,
    sector: { on: false, offset: 0 },
    direction: 1,
  };
}

/** Hvor på kartet et ekko kom fra. */
export function echoPosition({ origin, course, miles }: Echo): Point {
  return pointAlong(origin, course, miles);
}

export function setRadar(world: World, on: boolean): void {
  world.radar.on = on && has(world, 'radar');
}

export function setReach(world: World, miles: number): void {
  world.radar.reach = Math.min(config.range, Math.max(config.minRange, miles));
}

/** Retter sektoren mot en kurs og slår den på. */
export function aimSector(world: World, course: number): void {
  world.radar.sector = { on: true, offset: offsetTo(world.vessel, course) };
}

/** Kursen til midten av sektoren. */
export function sectorCourse({ vessel, radar }: World): number {
  return courseAt(vessel, radar.sector.offset);
}

export function setSector(world: World, on: boolean): void {
  const { radar } = world;
  radar.sector.on = on;
  if (!on) radar.direction = 1;
}

/** Så langt unna høres spillerens radar med rekkevidden som er valgt. */
export function heardAt(reach: number): number {
  return (reach * config.exposureRange) / config.range;
}

/** Om strålen passerer målet i dette steget. */
export function beamPasses(beam: number, direction: 1 | -1, target: number): boolean {
  const ahead = turnBetween(beam, target) * direction;
  return ahead >= 0 && ahead < config.degreesPerSecond;
}

export function sweepOwnRadar(world: World, events: WorldEvent[]): void {
  const { radar } = world;
  world.echoes = world.echoes.filter((e) => world.time - e.time < config.echoSeconds);
  if (!radar.on) return;
  paintTargets(world, events);
  exposeShip(world);
  turnBeam(world);
}

function paintTargets(world: World, events: WorldEvent[]): void {
  const { radar } = world;
  const here = world.vessel.position;
  const paint = (position: Point): boolean => {
    const course = bearingTo(here, position);
    const miles = distance(here, position);
    if (miles > radar.reach || !beamPasses(radar.beam, radar.direction, course)) return false;
    addEcho(world, here, position, config.range, false);
    return true;
  };
  for (const { position } of world.depots) paint(position);
  // En stasjon står stille og sender hele tiden, så radaren kjenner den igjen.
  for (const station of world.stations) if (paint(station.position)) uncover(station, events);
  for (const stranger of afloat(world)) if (paint(stranger.vessel.position)) reportContact(world, stranger, events);
  for (const threat of world.threats) {
    if (paint(threat.position)) threat.echoed = true;
  }
}

/** Melder et skip når en radar plukker det opp, men ikke igjen så lenge radaren har det. */
export function reportContact(world: World, { track, vessel }: Stranger, events: WorldEvent[]): void {
  const isNew = track.onRadar === null || world.time - track.onRadar > config.contactSeconds;
  track.onRadar = world.time;
  if (!isNew) return;
  const cell = cellOf(vessel.position);
  world.contacts = [...world.contacts, { time: world.time, cell }].slice(-CONFIG.radio.logged);
  events.push({ type: 'contact', cell });
}

/** Et ekko fra en radar ved `origin`, med litt feil i retning og avstand. */
export function addEcho(world: World, origin: Point, target: Point, range: number, shared: boolean): void {
  const miles = distance(origin, target) + randomNormal(world) * config.rangeError;
  world.echoes.push({
    origin,
    course: normalizeCourse(bearingTo(origin, target) + randomNormal(world) * config.courseError),
    miles: Math.min(range, Math.max(0, miles)),
    time: world.time,
    shared,
  });
}

/** Et fremmed skip hører radaren bare når strålen treffer det. */
function exposeShip(world: World): void {
  const { radar } = world;
  const here = world.vessel.position;
  for (const stranger of afloat(world)) {
    const there = stranger.vessel.position;
    if (distance(here, there) > heardAt(radar.reach)) continue;
    if (!beamPasses(radar.beam, radar.direction, bearingTo(here, there))) continue;
    const course = measureBearing(world, there, here);
    hunt(world, stranger, 'heard', pointAlong(there, course, CONFIG.stranger.chaseBearing));
    returnFire(world, stranger, 'heard', course);
  }
}

function turnBeam(world: World): void {
  const { radar } = world;
  radar.beam = normalizeCourse(radar.beam + config.degreesPerSecond * radar.direction);
  if (!radar.sector.on) return;
  const half = config.sectorWidth / 2;
  const course = sectorCourse(world);
  const offset = turnBetween(course, radar.beam);
  if (Math.abs(offset) < half) return;
  const side = offset > 0 ? 1 : -1;
  radar.beam = normalizeCourse(course + side * half);
  radar.direction = side === 1 ? -1 : 1;
}
