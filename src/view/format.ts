import { CONFIG } from '../sim/config';
import type { Contact } from '../sim/world';

export function formatCourse(degrees: number): string {
  return `${String(Math.round(degrees) % 360).padStart(3, '0')}°`;
}

export function formatKnots(knots: number): string {
  return `${knots.toFixed(1).replace('.', ',')} kn`;
}

/** Tid siden start som timer:minutter. */
export function formatClock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}

export function formatMiles(miles: number): string {
  return `${miles.toFixed(1).replace('.', ',')} nm`;
}

/** Hvor gammelt noe er. Det som er ferskere enn én radarrunde, regnes som nå. */
export function formatAge(seconds: number): string {
  const round = 360 / CONFIG.radar.degreesPerSecond;
  return seconds <= round ? 'nå' : `${Math.round(seconds / 60)} min siden`;
}

export function contactName({ number, kind }: Pick<Contact, 'number' | 'kind'>): string {
  return { unknown: `K${number}`, depot: `Depot ${number}`, vessel: `Skip ${number}` }[kind];
}
