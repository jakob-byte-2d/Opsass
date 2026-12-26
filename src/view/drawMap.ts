import { pointAlong, type Point } from '../sim/geometry';
import { knownThreats } from '../sim/threats';
import { predictTrack, type Vessel } from '../sim/vessel';
import { sights, type Sight, type World } from '../sim/world';
import type { Camera } from './camera';
import { PALETTE } from './palette';
import { drawTerrain } from './terrain';

/** Stripa beregnes så langt fram, og fortsetter så rett fram ut av skjermen. */
const PREDICT_SECONDS = 3600;
const PREDICT_INTERVAL = 10;
const FAR = 400;

export interface MapView {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  camera: Camera;
}

/**
 * Kartet er verden sett ovenfra: landskapet, det spilleren kan se, og kursstripa. Det instrumentene
 * måler, hører hjemme i fanene. Returnerer true når landskapet trenger ett bilde til.
 */
export function drawMap(view: MapView, world: World): boolean {
  const { ctx, width, height, camera } = view;
  const isUnfinished = drawTerrain(ctx, width, height, camera, world.seed);
  drawCourse(view, world.vessel);
  for (const sight of sights(world)) drawSight(view, sight);
  for (const { position } of world.decoys.burning) drawFlare(view, position);
  for (const { position } of world.hangar.out) drawDrone(view, position);
  for (const { position, course } of world.missiles) drawDart(view, position, course);
  for (const { position } of knownThreats(world)) if (position) drawFlare(view, position);
  drawHull(view, world.vessel.position, world.vessel.heading, PALETTE.ink);
  return isUnfinished;
}

/** Stripa følger svingen skipet kommer til å gjøre. Uten fart er den stiplet. */
function drawCourse({ ctx, camera }: MapView, vessel: Vessel): void {
  const idle = vessel.orderedSpeed === 0;
  const track = idle
    ? [vessel.position]
    : predictTrack(vessel, PREDICT_SECONDS, PREDICT_INTERVAL);
  ctx.strokeStyle = PALETTE.course;
  ctx.lineWidth = idle ? 3 : 4;
  ctx.lineJoin = 'round';
  ctx.setLineDash(idle ? [10, 8] : []);
  ctx.beginPath();
  for (const point of [...track, pointAlong(track[track.length - 1], vessel.orderedCourse, FAR)]) {
    const p = camera.toScreen(point);
    ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawSight(view: MapView, { kind, position, heading, visited }: Sight): void {
  if (kind === 'vessel') drawHull(view, position, heading, PALETTE.danger);
  else if (kind === 'depot') drawDepot(view, position, visited);
  else drawWreck(view, position);
}

/** En landingsplass. Den er tom i midten til skipet selv har vært der. */
function drawDepot({ ctx, camera }: MapView, position: Point, visited: boolean): void {
  const p = camera.toScreen(position);
  ctx.fillStyle = ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
  ctx.globalAlpha = 0.25;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
  if (visited) ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
}

function drawWreck({ ctx, camera }: MapView, position: Point): void {
  const p = camera.toScreen(position);
  ctx.strokeStyle = PALETTE.mutedInk;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x - 7, p.y - 7);
  ctx.lineTo(p.x + 7, p.y + 7);
  ctx.moveTo(p.x + 7, p.y - 7);
  ctx.lineTo(p.x - 7, p.y + 7);
  ctx.stroke();
}

function drawDrone({ ctx, camera }: MapView, position: Point): void {
  const p = camera.toScreen(position);
  ctx.fillStyle = PALETTE.drone;
  ctx.strokeStyle = PALETTE.paper;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 7);
  ctx.lineTo(p.x + 7, p.y);
  ctx.lineTo(p.x, p.y + 7);
  ctx.lineTo(p.x - 7, p.y);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
}

function drawDart({ ctx, camera }: MapView, position: Point, course: number): void {
  const p = camera.toScreen(position);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate((course * Math.PI) / 180);
  ctx.fillStyle = PALETTE.danger;
  ctx.strokeStyle = PALETTE.paper;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(4, 7);
  ctx.lineTo(-4, 7);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

/** Et lys mot landskapet: et narremål som brenner, eller et missil på vei. */
function drawFlare({ ctx, camera }: MapView, position: Point): void {
  const p = camera.toScreen(position);
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 14);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(0.35, PALETTE.heat);
  glow.addColorStop(1, 'rgba(217, 72, 15, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
  ctx.fill();
}

function drawHull(
  { ctx, camera }: MapView,
  position: Point,
  heading: number,
  color: string,
): void {
  const p = camera.toScreen(position);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate((heading * Math.PI) / 180);
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.bezierCurveTo(9, -7, 8, 5, 6, 14);
  ctx.lineTo(-6, 14);
  ctx.bezierCurveTo(-8, 5, -9, -7, 0, -18);
  ctx.fillStyle = color;
  ctx.strokeStyle = PALETTE.paper;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(-3, 1, 6, 7);
  ctx.restore();
}
