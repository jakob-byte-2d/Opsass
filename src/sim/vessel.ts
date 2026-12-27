import { CONFIG } from './config';
import { normalizeCourse, pointAlong, turnBetween, type Point } from './geometry';

/** Bare data, så tilstanden kan lagres som JSON. */
export interface Vessel {
  position: Point;
  /** Det skipet gjør nå. */
  heading: number;
  speed: number;
  /** Grader per sekund, positiv mot styrbord. */
  turnRate: number;
  /** Det spilleren har bestemt. */
  orderedCourse: number;
  orderedSpeed: number;
  /** Synker når skipet er skadet. */
  maxSpeed: number;
}

export function createVessel(position: Point = { x: 0, y: 0 }): Vessel {
  return {
    position,
    heading: 0,
    speed: 0,
    turnRate: 0,
    orderedCourse: 0,
    orderedSpeed: 0,
    maxSpeed: CONFIG.fullSpeed,
  };
}

export function orderCourse(vessel: Vessel, degrees: number): void {
  vessel.orderedCourse = normalizeCourse(Math.round(degrees));
}

export function orderSpeed(vessel: Vessel, knots: number): void {
  vessel.orderedSpeed = clamp(knots, 0, vessel.maxSpeed);
}

/** Flytter skipet ett sekund fram. Endrer `vessel`. */
export function advanceSecond(vessel: Vessel): void {
  vessel.speed = approach(vessel.speed, vessel.orderedSpeed, CONFIG.knotsPerSecond);

  const remaining = turnBetween(vessel.heading, vessel.orderedCourse);
  const limit = CONFIG.turnPerSecond * (vessel.speed / CONFIG.fullSpeed);
  const wanted = clamp(remaining / CONFIG.turnEaseSeconds, -limit, limit);
  vessel.turnRate = approach(vessel.turnRate, wanted, CONFIG.turnBuildUp);
  vessel.heading = normalizeCourse(vessel.heading + vessel.turnRate);

  vessel.position = pointAlong(vessel.position, vessel.heading, vessel.speed / 3600);
}

/** Veien skipet kommer til å følge med dagens ordre, med ett punkt per `interval` sekunder. */
export function predictTrack(vessel: Vessel, seconds: number, interval: number): Point[] {
  const copy = { ...vessel };
  const track = [copy.position];
  for (let second = 1; second <= seconds; second++) {
    advanceSecond(copy);
    if (second % interval === 0) track.push(copy.position);
  }
  return track;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function approach(value: number, target: number, step: number): number {
  return value + clamp(target - value, -step, step);
}

/** Vinkelen fra baugen til en kurs, i hele grader. Positiv er styrbord. */
export function offsetTo(vessel: Vessel, course: number): number {
  return Math.round(turnBetween(vessel.heading, course));
}

/** Kursen til noe som peker `offset` grader fra baugen. Den dreier med når skipet svinger. */
export function courseAt(vessel: Vessel, offset: number): number {
  return normalizeCourse(vessel.heading + offset);
}
