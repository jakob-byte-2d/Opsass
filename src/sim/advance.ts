import { CONFIG } from './config';
import { bearingTo, distance, normalizeAngle, pointAlong, type Point } from './geometry';
import { randomBetween, randomNormal } from './random';
import type { Depot, GameEvent, GameState } from './state';

const { world, vessel: vesselConfig, signals, depots: depotConfig } = CONFIG;

/** Setter mål for fartøyet. Punkter utenfor kartet flyttes inn til kanten. */
export function setDestination(state: GameState, target: Point): void {
  if (state.status !== 'underway') return;
  const destination = {
    x: Math.min(world.width, Math.max(0, target.x)),
    y: Math.min(world.height, Math.max(0, target.y)),
  };
  if (distance(state.vessel.position, destination) < 0.01) return;
  state.vessel.destination = destination;
  state.vessel.heading = bearingTo(state.vessel.position, destination);
}

export function stop(state: GameState): void {
  state.vessel.destination = null;
}

/** Drivstoff en rett strekning koster, medregnet grunnforbruket underveis. */
export function fuelForDistance(km: number): number {
  return km * (vesselConfig.fuelPerKm + vesselConfig.fuelPerMin / vesselConfig.speedKmPerMin);
}

/** Hvor langt fartøyet kommer på drivstoffet det har. */
export function remainingRange(state: GameState): number {
  return state.vessel.fuel / fuelForDistance(1);
}

/** Flytter spillet ett minutt fram. Endrer `state` og returnerer det som skjedde. */
export function advanceMinute(state: GameState): GameEvent[] {
  const events: GameEvent[] = [];
  if (state.status !== 'underway') return events;

  state.time += 1;
  moveVessel(state, events);
  visitDepot(state, events);
  if (state.depots.every((d) => d.discovered)) {
    state.status = 'won';
    state.vessel.destination = null;
    events.push({ type: 'won' });
    return events;
  }
  if (state.vessel.fuel <= 0) {
    state.status = 'stranded';
    state.vessel.destination = null;
    events.push({ type: 'stranded' });
    return events;
  }
  receiveSignals(state, events);
  return events;
}

function moveVessel(state: GameState, events: GameEvent[]): void {
  const { vessel } = state;
  let travelled = 0;
  if (vessel.destination) {
    const left = distance(vessel.position, vessel.destination);
    travelled = Math.min(vesselConfig.speedKmPerMin, left);
    if (left <= vesselConfig.speedKmPerMin) {
      vessel.position = vessel.destination;
      vessel.destination = null;
      events.push({ type: 'arrived' });
    } else {
      vessel.position = pointAlong(vessel.position, vessel.heading, travelled);
    }
  }
  const used = travelled * vesselConfig.fuelPerKm + vesselConfig.fuelPerMin;
  vessel.fuel = Math.max(0, vessel.fuel - used);
}

function visitDepot(state: GameState, events: GameEvent[]): void {
  const depot = state.depots.find(
    (d) => distance(d.position, state.vessel.position) <= depotConfig.sightRange,
  );
  if (!depot) {
    state.dockedAt = null;
    return;
  }
  const label = labelFor(state, depot);
  state.vessel.fuel = vesselConfig.fuelCapacity;
  if (!depot.discovered) {
    depot.discovered = true;
    const remaining = state.depots.filter((d) => !d.discovered).length;
    events.push({ type: 'discovered', label, remaining });
  } else if (state.dockedAt !== depot.id) {
    events.push({ type: 'refueled', label });
  }
  state.dockedAt = depot.id;
}

function receiveSignals(state: GameState, events: GameEvent[]): void {
  for (const depot of state.depots) {
    if (depot.discovered || state.time < depot.nextTransmission) continue;
    depot.nextTransmission =
      state.time + Math.round(randomBetween(state, signals.minInterval, signals.maxInterval));

    const origin = state.vessel.position;
    if (distance(origin, depot.position) > signals.receptionRange) continue;

    const firstContact = depot.label === null;
    const error = Math.max(
      -signals.errorMax,
      Math.min(signals.errorMax, randomNormal(state) * signals.errorSd),
    );
    const bearing = {
      label: labelFor(state, depot),
      origin: { ...origin },
      angle: normalizeAngle(bearingTo(origin, depot.position) + error),
      time: state.time,
    };
    state.bearings.push(bearing);
    events.push({ type: 'bearing', bearing, firstContact });
  }
}

/** Signalene får bokstav i den rekkefølgen spilleren møter dem. */
function labelFor(state: GameState, depot: Depot): string {
  if (depot.label === null) {
    const known = state.depots.filter((d) => d.label !== null).length;
    depot.label = String.fromCharCode('A'.charCodeAt(0) + known);
  }
  return depot.label;
}
