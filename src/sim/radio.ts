import { CONFIG } from './config';
import { cellOf } from './grid';
import { randomBetween, type RandomSource } from './random';
import type { World, WorldEvent } from './world';

/** Senderen til et depot. Den sender kolonne og rad annenhver gang. */
export interface Station {
  /** I kHz. */
  frequency: number;
  /** Når i syklusen den sender. */
  offset: number;
  heardColumn: boolean;
  heardRow: boolean;
}

/** Det spilleren har fått vite på en frekvens. */
export interface Clue {
  frequency: number;
  column: number | null;
  row: number | null;
}

const { minFrequency, maxFrequency, step, minGap, bandwidth, messageSeconds } = CONFIG.radio;

export function createStations(source: RandomSource, count: number): Station[] {
  const taken: number[] = [minFrequency];
  while (taken.length <= count) {
    const steps = Math.round(randomBetween(source, 0, (maxFrequency - minFrequency) / step));
    const frequency = minFrequency + steps * step;
    if (taken.every((other) => Math.abs(other - frequency) >= minGap)) taken.push(frequency);
  }
  return taken.slice(1).map((frequency) => ({
    frequency,
    offset: Math.floor(randomBetween(source, 0, messageSeconds)),
    heardColumn: false,
    heardRow: false,
  }));
}

export function tuneRadio(world: World, frequency: number): void {
  const rounded = Math.round(frequency / step) * step;
  world.radio.frequency = Math.min(maxFrequency, Math.max(minFrequency, rounded));
}

/** Et depot slutter å sende når spilleren har funnet det. */
function activeDepots(world: World) {
  return world.depots.filter((d) => d.track.number === null);
}

/** Fra 0 (bare støy) til 1 (midt på en sender). */
export function radioStrength(world: World): number {
  const senders = activeDepots(world).map((d) => d.station.frequency);
  if (!world.stranger.destroyed) senders.push(world.coded.frequency);
  const gaps = senders.map((frequency) => Math.abs(frequency - world.radio.frequency));
  return Math.max(0, 1 - Math.min(...gaps, bandwidth) / bandwidth);
}

export function receiveRadio(world: World, events: WorldEvent[]): void {
  for (const { station, position } of activeDepots(world)) {
    if (station.frequency !== world.radio.frequency) continue;
    const clock = world.time + station.offset;
    if (clock % messageSeconds !== 0) continue;
    const isColumn = (clock / messageSeconds) % 2 === 0;
    const isNew = isColumn ? !station.heardColumn : !station.heardRow;
    if (isColumn) station.heardColumn = true;
    else station.heardRow = true;
    const cell = cellOf(position);
    if (isNew) {
      events.push({
        type: 'message',
        frequency: station.frequency,
        column: isColumn ? cell.column : null,
        row: isColumn ? null : cell.row,
      });
    }
  }
}

export function radioClues(world: World): Clue[] {
  return activeDepots(world)
    .filter(({ station }) => station.heardColumn || station.heardRow)
    .map(({ station, position }) => {
      const cell = cellOf(position);
      return {
        frequency: station.frequency,
        column: station.heardColumn ? cell.column : null,
        row: station.heardRow ? cell.row : null,
      };
    })
    .sort((a, b) => a.frequency - b.frequency);
}
