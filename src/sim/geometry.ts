/** Avstand i nautiske mil. x øker mot øst, y mot sør. Kurs er grader med klokka fra nord. */
export interface Point {
  x: number;
  y: number;
}

export function normalizeCourse(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

/** Korteste vei fra én kurs til en annen: negativ mot babord, positiv mot styrbord. */
export function turnBetween(from: number, to: number): number {
  return normalizeCourse(to - from + 180) - 180;
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function bearingTo(from: Point, to: Point): number {
  return normalizeCourse((Math.atan2(to.x - from.x, from.y - to.y) * 180) / Math.PI);
}

export function pointAlong(from: Point, course: number, distance: number): Point {
  const radians = (course * Math.PI) / 180;
  return {
    x: from.x + Math.sin(radians) * distance,
    y: from.y - Math.cos(radians) * distance,
  };
}
