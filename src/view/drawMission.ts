import { knownSoldier } from '../sim/mission';
import type { World } from '../sim/world';
import type { Point } from '../sim/geometry';
import { circle, shade } from './canvas';
import type { MapView } from './drawMap';
import { signPlace } from './facility';
import { FONT, PALETTE } from './palette';

/** Et hus og en person, i en rute på 24. */
const HOUSE = new Path2D('M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6');
const PERSON = new Path2D('M15 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0M12 9v7M6 9l6 3 6-3M8 22l4-6 4 6');

/** Området soldaten er i. Det forsvinner når soldaten er funnet. */
export function drawSearchArea({ ctx, camera }: MapView, { mission }: World): void {
  if (mission.found) return;
  const { center, radius } = mission.search;
  const p = camera.toScreen(center);
  circle(ctx, radius * camera.scale, p);
  ctx.fillStyle = ctx.strokeStyle = PALETTE.beam;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 6]);
  shade(ctx, 0.7);
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  write(ctx, 'Missing soldier', p.x, p.y);
}

/** Basen, og soldaten når den er funnet. */
export function drawMission(view: MapView, world: World): void {
  const isHomeward = world.mission.aboardAt !== null;
  const base = signPlace(view.camera, world.mission.base, 'base');
  drawPlace(view, base, HOUSE, 'Base', isHomeward);
  const soldier = knownSoldier(world);
  if (soldier) drawPlace(view, view.camera.toScreen(soldier), PERSON, 'Soldier', true);
}

/** Det neste stedet spilleren skal til, er gult. */
function drawPlace({ ctx }: MapView, p: Point, icon: Path2D, name: string, isNext: boolean): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(20, 0);
  ctx.lineTo(0, 20);
  ctx.lineTo(-20, 0);
  ctx.closePath();
  ctx.fillStyle = isNext ? PALETTE.beam : PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.5;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.scale(0.75, 0.75);
  ctx.translate(-12, -12);
  ctx.stroke(icon);
  ctx.restore();
  write(ctx, name, 0, 29);
  ctx.restore();
}

function write(ctx: CanvasRenderingContext2D, text: string, x: number, y: number): void {
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.ink;
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
}
