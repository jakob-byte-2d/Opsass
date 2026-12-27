import { CONFIG } from '../sim/config';
import { pointAlong, type Point } from '../sim/geometry';

export const O: Point = { x: 0, y: 0 };

/** Tilpasser lerretet til størrelsen på skjermen og til skarpe piksler. */
export function fitCanvas(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): void {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * ratio);
  const height = Math.round(canvas.clientHeight * ratio);
  if (canvas.width === width && canvas.height === height) return;
  canvas.width = width;
  canvas.height = height;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

/** Lerretet måler vinkler fra øst, kursene fra nord. */
export function toRadians(course: number): number {
  return ((course - 90) * Math.PI) / 180;
}

/** En strek i retning `course`, fra og til så langt fra `origin`. */
export function ray(ctx: CanvasRenderingContext2D, course: number, from: number, to: number, origin = O): void {
  const [a, b] = [pointAlong(origin, course, from), pointAlong(origin, course, to)];
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

export function circle(ctx: CanvasRenderingContext2D, radius: number, center: Point = O): void {
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
}

/** Et kakestykke med midten i retning `course`. */
export function wedge(
  ctx: CanvasRenderingContext2D,
  from: Point,
  radius: number,
  course: number,
  width: number,
): void {
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.arc(from.x, from.y, radius, toRadians(course - width / 2), toRadians(course + width / 2));
  ctx.closePath();
}

/** Fyller formen så svakt at bakken synes gjennom, og tegner kanten. Lavere `strength` gjør begge svakere. */
export function shade(ctx: CanvasRenderingContext2D, strength = 1): void {
  ctx.globalAlpha = 0.12 * strength;
  ctx.fill();
  ctx.globalAlpha = strength;
  ctx.stroke();
}

/** Feltet et missil søker i: kjeglen til søkeren, dratt fra der søket begynner til der det slutter. */
export function traceSeekField(
  ctx: CanvasRenderingContext2D,
  origin: Point,
  course: number,
  seekFrom: number,
  scale: number,
): void {
  const { seekLength, seekerRange, seekerField } = CONFIG.missiles;
  const start = pointAlong(origin, course, seekFrom * scale);
  const end = pointAlong(origin, course, (seekFrom + seekLength) * scale);
  const reach = seekerRange * scale;
  const half = seekerField / 2;
  const right = pointAlong(start, course + half, reach);
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.arc(end.x, end.y, reach, toRadians(course - half), toRadians(course + half));
  ctx.lineTo(right.x, right.y);
  ctx.closePath();
}
