export function formatCourse(radians: number): string {
  const degrees = Math.round((radians * 180) / Math.PI) % 360;
  return `${String(degrees).padStart(3, '0')}°`;
}

export function formatDuration(minutes: number): string {
  const rounded = Math.round(minutes);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return h === 0 ? `${m} min` : `${h} t ${m} min`;
}

/** Tid siden start som timer:minutter. */
export function formatClock(minutes: number): string {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}
