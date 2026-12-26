import { CONFIG } from './config';
import { allDepotsFound, type World, type WorldEvent } from './world';

const { capacity, idlePerHour, perCubicKnot, lowShare } = CONFIG.fuel;

/** Forbruket stiger bratt med farten, så rask flukt koster rekkevidde. */
export function burnPerHour(knots: number): number {
  return idlePerHour + perCubicKnot * knots ** 3;
}

/** Hvor langt drivstoffet rekker med en fast fart, i nautiske mil. */
export function rangeAt(world: World, knots: number): number {
  return (world.fuel / burnPerHour(knots)) * knots;
}

export function fuelShare(world: World): number {
  return world.fuel / capacity;
}

export function isFuelLow(world: World): boolean {
  return fuelShare(world) <= lowShare;
}

export function burnFuel(world: World, events: WorldEvent[]): void {
  const wasLow = isFuelLow(world);
  world.fuel = Math.max(0, world.fuel - burnPerHour(world.vessel.speed) / 3600);
  // Et vunnet kart kan ikke tapes.
  if (allDepotsFound(world)) return;
  if (world.fuel === 0) {
    world.defeat = 'fuel';
    events.push({ type: 'outOfFuel' });
  } else if (!wasLow && isFuelLow(world)) {
    events.push({ type: 'lowFuel' });
  }
}

export function refuel(world: World): void {
  world.fuel = capacity;
}
