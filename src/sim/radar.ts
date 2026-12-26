import { CONFIG } from './config';
import { bearingTo, distance, normalizeCourse, pointAlong, turnBetween, type Point } from './geometry';
import { random, randomBetween, randomNormal } from './random';
import { returnFire } from './threats';
import { hunt, measureBearing, type World } from './world';

export interface Radar {
  on: boolean;
  /** Retningen strålen peker, i grader fra nord. */
  beam: number;
}

/** Radaren til spilleren har mer å stille på. */
export interface OwnRadar extends Radar {
  /** Forsterkning fra 0 til 1. Mer gir lengre rekkevidde og mer støy. */
  gain: number;
  /** Med sektor går strålen fram og tilbake rundt `course` i stedet for rundt hele horisonten. */
  sector: { on: boolean; course: number };
  /** 1 med klokka og -1 mot. */
  direction: 1 | -1;
}

/** Et lysende punkt på skjermen. Det kan være noe, eller bare støy. Målt fra skipet da det kom. */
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
    gain: config.startGain,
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

export function setGain(world: World, gain: number): void {
  world.radar.gain = Math.min(1, Math.max(0, gain));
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

/** Så langt unna gir et mål ekko med denne forsterkningen. */
export function radarReach(gain: number): number {
  return config.minRange + gain * (config.range - config.minRange);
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
  // Jammeren overdøver skipets egen radar, men den kan fortsatt høres.
  if (!world.jammer.on) paintTargets(world);
  paintNoise(world);
  exposeShip(world);
  turnBeam(radar);
}

function paintTargets(world: World): void {
  const { radar, stranger } = world;
  const here = world.vessel.position;
  const reach = radarReach(radar.gain);
  const paint = (position: Point): boolean => {
    const course = bearingTo(here, position);
    const miles = distance(here, position);
    if (miles > reach || !beamPasses(radar.beam, radar.direction, course)) return false;
    // Ytterst i rekkevidden kommer ekkoet bare noen ganger.
    if (random(world) > (reach - miles) / config.fringe) return false;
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

/** Falske ekko. De kommer på nye steder hver runde, mens et mål blir stående. */
function paintNoise(world: World): void {
  const { gain, beam, sector } = world.radar;
  const share = sector.on ? config.sectorNoise : 1;
  const perRound = world.jammer.on ? config.jammedNoise : config.noise * gain ** 3 * share;
  if (random(world) >= (perRound * config.degreesPerSecond) / 360) return;
  addEcho(world, beam, config.range * Math.sqrt(randomBetween(world, 0.02, 1)));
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
  if (stranger.destroyed || distance(here, there) > config.exposureRange) return;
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
