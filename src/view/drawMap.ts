import { CONFIG } from '../sim/config';
import { pointAlong, type Point } from '../sim/geometry';
import { predictTrack, type Vessel } from '../sim/vessel';
import { contacts, type World } from '../sim/world';
import type { Camera } from './camera';
import { contactName } from './format';
import { PALETTE } from './palette';

const FONT = 'B612, system-ui, sans-serif';
/** Stripa beregnes så langt fram, og fortsetter så rett fram ut av skjermen. */
const PREDICT_SECONDS = 3600;
const PREDICT_INTERVAL = 10;
const TICK_SECONDS = 600;
const FAR = 400;
const CONTACT_COLOR = { unknown: PALETTE.radar, depot: PALETTE.ink, vessel: PALETTE.danger };

export interface MapView {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  camera: Camera;
  showBearings: boolean;
}

export function drawMap(view: MapView, world: World, wake: readonly Point[]): void {
  const { vessel } = world;
  drawGrid(view);
  if (world.radar.on) drawRadarRings(view, vessel);
  drawWake(view, vessel, wake);
  if (vessel.orderedSpeed > 0) drawCourse(view, vessel);
  else drawIdleCourse(view, vessel);
  if (view.showBearings) drawBearings(view, world);
  drawContacts(view, world);
  drawVessel(view, vessel);
  drawScale(view);
}

/** Rutene er alltid lette å telle: 1, 5 eller 25 nautiske mil etter zoom. */
function gridStep(scale: number): number {
  return [1, 5, 25].find((step) => step * scale >= 28) ?? 25;
}

function drawGrid({ ctx, width, height, camera }: MapView): void {
  ctx.fillStyle = PALETTE.chart;
  ctx.fillRect(0, 0, width, height);
  const step = gridStep(camera.scale);
  const from = camera.toWorld({ x: 0, y: 0 });
  const to = camera.toWorld({ x: width, y: height });
  ctx.lineWidth = 1;
  for (let i = Math.ceil(from.x / step); i * step <= to.x; i++) {
    const x = Math.round(camera.toScreen({ x: i * step, y: 0 }).x) + 0.5;
    line(ctx, { x, y: 0 }, { x, y: height }, i % 5 === 0);
  }
  for (let i = Math.ceil(from.y / step); i * step <= to.y; i++) {
    const y = Math.round(camera.toScreen({ x: 0, y: i * step }).y) + 0.5;
    line(ctx, { x: 0, y }, { x: width, y }, i % 5 === 0);
  }
}

function line(ctx: CanvasRenderingContext2D, a: Point, b: Point, strong: boolean): void {
  ctx.strokeStyle = strong ? PALETTE.gridStrong : PALETTE.grid;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function drawPath({ ctx, camera }: MapView, points: readonly Point[]): void {
  ctx.beginPath();
  for (const point of points) {
    const p = camera.toScreen(point);
    ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}

function drawWake(view: MapView, vessel: Vessel, wake: readonly Point[]): void {
  const { ctx } = view;
  ctx.strokeStyle = PALETTE.text;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([2, 5]);
  drawPath(view, [...wake, vessel.position]);
  ctx.setLineDash([]);
}

/** Stripa følger svingen skipet kommer til å gjøre. Strekene viser hvert tiende minutt. */
function drawCourse(view: MapView, vessel: Vessel): void {
  const { ctx, camera } = view;
  const track = predictTrack(vessel, PREDICT_SECONDS, PREDICT_INTERVAL);
  const end = track[track.length - 1];
  ctx.strokeStyle = PALETTE.course;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  drawPath(view, [...track, pointAlong(end, vessel.orderedCourse, FAR)]);

  const stride = TICK_SECONDS / PREDICT_INTERVAL;
  ctx.fillStyle = PALETTE.course;
  ctx.font = `700 12px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  const vesselAt = camera.toScreen(vessel.position);
  for (let i = stride; i < track.length; i += stride) {
    const p = camera.toScreen(track[i]);
    const before = camera.toScreen(track[i - 1]);
    const length = Math.hypot(p.x - before.x, p.y - before.y);
    if (length * stride < 24 || Math.hypot(p.x - vesselAt.x, p.y - vesselAt.y) < 24) continue;
    const side = { x: -(p.y - before.y) / length, y: (p.x - before.x) / length };
    ctx.beginPath();
    ctx.moveTo(p.x - side.x * 8, p.y - side.y * 8);
    ctx.lineTo(p.x + side.x * 8, p.y + side.y * 8);
    ctx.stroke();
    // Teksten vokser bort fra stripa, så den aldri ligger oppå den.
    ctx.textAlign = side.x > 0.3 ? 'left' : side.x < -0.3 ? 'right' : 'center';
    // Når merkene står tett, får bare hver halvtime tekst.
    if (length * stride < 52 && (i / stride) % 3 !== 0) continue;
    const label = `${(i * PREDICT_INTERVAL) / 60} min`;
    ctx.fillText(label, p.x + side.x * 14, p.y + side.y * 18);
  }
}

/** Uten fart går skipet ingen steder, men den valgte retningen vises likevel. */
function drawIdleCourse(view: MapView, vessel: Vessel): void {
  const { ctx } = view;
  ctx.strokeStyle = PALETTE.course;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  drawPath(view, [vessel.position, pointAlong(vessel.position, vessel.orderedCourse, FAR)]);
  ctx.setLineDash([]);
}

/** Indre ring er det radaren ser. Ytre ring er hvor langt unna den kan høres. */
function drawRadarRings({ ctx, camera }: MapView, vessel: Vessel): void {
  const p = camera.toScreen(vessel.position);
  const { range, exposureRange } = CONFIG.radar;
  ctx.strokeStyle = PALETTE.radar;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, range * camera.scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 7]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, exposureRange * camera.scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Linja er like lang som hørevidden: radaren må ha vært et sted langs den. */
function drawBearings({ ctx, camera }: MapView, world: World): void {
  ctx.strokeStyle = ctx.fillStyle = PALETTE.bearing;
  world.bearings.forEach((bearing, i) => {
    const newest = i === world.bearings.length - 1;
    const age = (world.time - bearing.time) / CONFIG.listening.keepSeconds;
    const from = camera.toScreen(bearing.origin);
    const to = camera.toScreen(
      pointAlong(bearing.origin, bearing.course, CONFIG.radar.exposureRange),
    );
    ctx.globalAlpha = 0.85 - 0.6 * age;
    ctx.lineWidth = newest ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(from.x, from.y, 3, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

/** En kontakt er en åpen ring til skipet er nær nok til å se om det er et depot eller et skip. */
function drawContacts({ ctx, camera }: MapView, world: World): void {
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const contact of contacts(world)) {
    const p = camera.toScreen(contact.position);
    ctx.fillStyle = ctx.strokeStyle = CONTACT_COLOR[contact.kind];
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (contact.kind === 'depot') {
      ctx.rect(p.x - 8, p.y - 8, 16, 16);
      ctx.fill();
    } else if (contact.kind === 'vessel') {
      ctx.moveTo(p.x, p.y - 11);
      ctx.lineTo(p.x + 10, p.y + 7);
      ctx.lineTo(p.x - 10, p.y + 7);
      ctx.fill();
    } else {
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    const name = contactName(contact);
    ctx.strokeStyle = PALETTE.chart;
    ctx.lineWidth = 4;
    ctx.strokeText(name, p.x + 15, p.y + 1);
    ctx.fillText(name, p.x + 15, p.y + 1);
  }
}

function drawVessel({ ctx, camera }: MapView, vessel: Vessel): void {
  const p = camera.toScreen(vessel.position);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate((vessel.heading * Math.PI) / 180);
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.bezierCurveTo(9, -7, 8, 5, 6, 14);
  ctx.lineTo(-6, 14);
  ctx.bezierCurveTo(-8, 5, -9, -7, 0, -18);
  ctx.fillStyle = PALETTE.ink;
  ctx.strokeStyle = PALETTE.chart;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = PALETTE.chart;
  ctx.fillRect(-3, 1, 6, 7);
  ctx.restore();
}

function drawScale({ ctx, height, camera }: MapView): void {
  const step = gridStep(camera.scale);
  const length = step * camera.scale;
  const y = height - 14;
  ctx.strokeStyle = ctx.fillStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(14, y - 5);
  ctx.lineTo(14, y);
  ctx.lineTo(14 + length, y);
  ctx.lineTo(14 + length, y - 5);
  ctx.stroke();
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${step} nm`, 14, y - 10);
}
