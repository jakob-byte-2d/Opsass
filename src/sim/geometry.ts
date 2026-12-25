/** x øker mot øst, y øker mot sør. Kurs og peiling er 0 mot nord og øker med klokka. */
export interface Point {
  x: number;
  y: number;
}

export const TAU = Math.PI * 2;

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function normalizeAngle(angle: number): number {
  return ((angle % TAU) + TAU) % TAU;
}

export function bearingTo(from: Point, to: Point): number {
  return normalizeAngle(Math.atan2(to.x - from.x, from.y - to.y));
}

export function pointAlong(from: Point, bearing: number, length: number): Point {
  return {
    x: from.x + Math.sin(bearing) * length,
    y: from.y - Math.cos(bearing) * length,
  };
}
