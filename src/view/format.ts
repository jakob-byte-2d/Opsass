import { CONFIG } from '../sim/config';
import { columnName, rowName } from '../sim/grid';
import { bearingTo, distance, type Point } from '../sim/geometry';

export function formatCourse(degrees: number): string {
  return `${String(Math.round(degrees) % 360).padStart(3, '0')}°`;
}

/** Vinkelen fra baugen, slik den sies om bord. */
export function formatOffset(degrees: number): string {
  if (degrees === 0) return 'rett forut';
  if (Math.abs(degrees) === 180) return 'rett akterut';
  return `${Math.abs(degrees)}° om ${degrees > 0 ? 'styrbord' : 'babord'}`;
}

/** `kHz` vises som MHz med én desimal. */
export function formatFrequency(kHz: number): string {
  return (kHz / 1000).toFixed(1).replace('.', ',');
}

/** En andel som prosent. Rundes opp, så 0 % betyr helt tom. */
export function formatShare(share: number): string {
  return `${Math.ceil(share * 100)} %`;
}

export function formatHeat(strength: number): string {
  if (strength > 0.66) return 'sterk varme';
  return strength > 0.33 ? 'middels varme' : 'svak varme';
}

/** Det spilleren vet om en rute, som «K7», «kolonne K» eller «rad 7». */
export function formatCell(column: number | null, row: number | null): string {
  if (column !== null && row !== null) return `rute ${columnName(column)}${rowName(row)}`;
  if (column !== null) return `kolonne ${columnName(column)}`;
  return row === null ? '' : `rad ${rowName(row)}`;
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

/** Retning og avstand sett fra et sted, som «248°, 18,2 nm». */
export function formatPlace(from: Point, to: Point): string {
  return `${formatCourse(bearingTo(from, to))}, ${formatMiles(distance(from, to))}`;
}
