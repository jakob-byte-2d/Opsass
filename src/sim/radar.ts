import { CONFIG } from './config';
import { bearingTo, distance, normalizeCourse, pointAlong, turnBetween, type Point } from './geometry';
import { randomNormal } from './random';
import { returnFire } from './threats';
import { hunt, measureBearing, type World } from './world';

export interface Radar {
  on: boolean;
  /** Retningen strålen peker, i grader fra nord. */
  beam: number;
}

/** Radaren til spilleren har mer å stille på. */
export interface OwnRadar extends Radar {
  /** Valgt rekkevidde i nautiske mil. Lenger gjør at radaren også høres lenger unna. */
  reach: number;
  /** Med sektor går strålen fram og tilbake rundt `course` i stedet for rundt hele horisonten. */
  sector: { on: boolean; course: number };
  /** 1 med klokka og -1 mot. */
  direction: 1 | -1;
}

/** Et lysende punkt på skjermen. Målt fra skipet da det kom. */
export interface Echo {
  /** Der skipet var da ekkoet kom. */
  origin: Point;
  course: number;
  miles: number;
  time: number;
}

const config = CONFIG.radar;

export function createOwnRadar(): OwnRadar {
  return {
    on: false,
    beam: 0,
    reach: config.startReach,
    sector: { on: false, course: 0 },
    direction: 1,
  };
}

/** Hvor på kartet et ekko kom fra. */
export function echoPosition({ origin, course, miles }: Echo): Point {
  return pointAlong(origin, course, miles);
}

export function setRadar(world: World, on: boolean): void {
  world.radar.on = on;
}

export function setReach(world: World, miles: number): void {
  world.radar.reach = Math.min(config.range, Math.max(config.minRange, miles));
}

/** Retter sektoren mot en kurs og slår den på. */
export function aimSector(world: World, course: number): void {
  world.radar.sector = { on: true, course: normalizeCourse(Math.round(course)) };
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

export function sweepOwnRadar(world: World): void {
  const { radar } = world;
  world.echoes = world.echoes.filter((e) => world.time - e.time < config.echoSeconds);
  if (!radar.on) return;
  // Jammeren blinder skipets egen radar, men den kan fortsatt høres.
  if (!world.jammer.on) paintTargets(world);
  exposeShip(world);
  turnBeam(radar);
}

function paintTargets(world: World): void {
  const { radar, stranger } = world;
  const here = world.vessel.position;
  const paint = (position: Point): boolean => {
    const course = bearingTo(here, position);
    const miles = distance(here, position);
    if (miles > radar.reach || !beamPasses(radar.beam, radar.direction, course)) return false;
    addEcho(
      world,
      course + randomNormal(world) * config.courseError,
      miles + randomNormal(world) * config.rangeError,
    );
    return true;
  };
  for (const { position } of world.depots) paint(position);
  if (!stranger.destroyed) paint(stranger.vessel.position);
  for (const threat of world.threats) {
    if (paint(threat.position)) threat.echoed = true;
  }
}

function addEcho(world: World, course: number, miles: number): void {
  world.echoes.push({
    origin: world.vessel.position,
    course: normalizeCourse(course),
    miles: Math.min(config.range, Math.max(0, miles)),
    time: world.time,
  });
}

/** Det fremmede skipet hører radaren bare når strålen treffer det. */
function exposeShip(world: World): void {
  const { radar, stranger } = world;
  const here = world.vessel.position;
  const there = stranger.vessel.position;
  if (stranger.destroyed || distance(here, there) > heardAt(radar.reach)) return;
  if (!beamPasses(radar.beam, radar.direction, bearingTo(here, there))) return;
  const course = measureBearing(world, there, here);
  hunt(world, 'heard', pointAlong(there, course, CONFIG.stranger.chaseBearing));
  returnFire(world, 'heard', course);
}

function turnBeam(radar: OwnRadar): void {
  radar.beam = normalizeCourse(radar.beam + config.degreesPerSecond * radar.direction);
  if (!radar.sector.on) return;
  const half = config.sectorWidth / 2;
  const offset = turnBetween(radar.sector.course, radar.beam);
  if (Math.abs(offset) < half) return;
  const side = offset > 0 ? 1 : -1;
  radar.beam = normalizeCourse(radar.sector.course + side * half);
  radar.direction = side === 1 ? -1 : 1;
}
