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

export function contactName({ number, discovered }: Pick<Contact, 'number' | 'discovered'>): string {
  return discovered ? `Depot ${number}` : `K${number}`;
}
