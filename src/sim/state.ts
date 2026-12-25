import type { Point } from './geometry';

export type GameStatus = 'underway' | 'won' | 'stranded';

export interface Vessel {
  position: Point;
  heading: number;
  destination: Point | null;
  fuel: number;
}

export interface Depot {
  id: number;
  position: Point;
  discovered: boolean;
  /** Bokstaven spilleren kjenner signalet under. Null til det er hørt eller funnet. */
  label: string | null;
  nextTransmission: number;
}

/** Én mottatt sending: retningen den kom fra, målt der fartøyet var da. */
export interface Bearing {
  label: string;
  origin: Point;
  angle: number;
  time: number;
}

/** Bare data, så hele spillet kan lagres som JSON. */
export interface GameState {
  seed: number;
  rngState: number;
  time: number;
  status: GameStatus;
  vessel: Vessel;
  depots: Depot[];
  /** Depotet fartøyet ligger ved nå. */
  dockedAt: number | null;
  bearings: Bearing[];
}

export type GameEvent =
  | { type: 'bearing'; bearing: Bearing; firstContact: boolean }
  | { type: 'discovered'; label: string; remaining: number }
  | { type: 'refueled'; label: string }
  | { type: 'arrived' }
  | { type: 'stranded' }
  | { type: 'won' };
