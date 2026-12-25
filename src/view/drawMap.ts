import { remainingRange } from '../sim/advance';
import { CONFIG } from '../sim/config';
import { distance, pointAlong, type Point } from '../sim/geometry';
import type { Bearing, GameState } from '../sim/state';
import type { Camera } from './camera';
import { PALETTE, signalColor } from './palette';

const GRID_KM = 100;
const FONT = '"B612 Mono", ui-monospace, monospace';

export interface MapView {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  camera: Camera;
  hiddenSignals: ReadonlySet<string>;
  /** Hvor nytt siste signal er, fra 1 (akkurat nå) til 0. */
  pulse: number;
}

/** Tegner bare det spilleren vet. Uoppdagede depoter skal aldri nå hit. */
export function drawMap(view: MapView, state: GameState): void {
  const { ctx, width, height } = view;
  ctx.fillStyle = PALETTE.outside;
  ctx.fillRect(0, 0, width, height);
  drawChart(view);

  ctx.save();
  const a = view.camera.toScreen({ x: 0, y: 0 });
  const b = view.camera.toScreen({ x: CONFIG.world.width, y: CONFIG.world.height });
  ctx.beginPath();
  ctx.rect(a.x, a.y, b.x - a.x, b.y - a.y);
  ctx.clip();
  drawRange(view, state);
  drawBearings(view, state);
  ctx.restore();

  drawDepots(view, state);
  drawCourse(view, state);
  drawVessel(view, state);
}

function drawChart({ ctx, camera }: MapView): void {
  const { width: w, height: h } = CONFIG.world;
  const a = camera.toScreen({ x: 0, y: 0 });
  const b = camera.toScreen({ x: w, y: h });
  ctx.fillStyle = PALETTE.chart;
  ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);

  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = GRID_KM; x < w; x += GRID_KM) {
    const sx = Math.round(camera.toScreen({ x, y: 0 }).x) + 0.5;
    ctx.moveTo(sx, a.y);
    ctx.lineTo(sx, b.y);
  }
  for (let y = GRID_KM; y < h; y += GRID_KM) {
    const sy = Math.round(camera.toScreen({ x: 0, y }).y) + 0.5;
    ctx.moveTo(a.x, sy);
    ctx.lineTo(b.x, sy);
  }
  ctx.stroke();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);

  // Målestokk: én rute i nederste venstre hjørne av kartet.
  const left = camera.toScreen({ x: 0, y: h });
  const right = camera.toScreen({ x: GRID_KM, y: h });
  ctx.fillStyle = PALETTE.gridText;
  ctx.font = `11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${GRID_KM} km`, (left.x + right.x) / 2, left.y - 7);
}

function drawRange({ ctx, camera }: MapView, state: GameState): void {
  const center = camera.toScreen(state.vessel.position);
  ctx.strokeStyle = PALETTE.gridText;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([2, 6]);
  ctx.beginPath();
  ctx.arc(center.x, center.y, remainingRange(state) * camera.scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawBearings(view: MapView, state: GameState): void {
  const found = new Set(state.depots.filter((d) => d.discovered).map((d) => d.label));
  const bySignal = new Map<string, Bearing[]>();
  for (const bearing of state.bearings) {
    if (found.has(bearing.label) || view.hiddenSignals.has(bearing.label)) continue;
    const list = bySignal.get(bearing.label) ?? [];
    list.push(bearing);
    bySignal.set(bearing.label, list);
  }
  const newest = state.bearings.at(-1);
  for (const list of bySignal.values()) {
    list.forEach((bearing, i) => {
      const age = list.length - 1 - i;
      const alpha = Math.max(0.35, 0.95 - age * 0.15);
      const extra = bearing === newest ? view.pulse * 5 : 0;
      drawBearing(view, bearing, alpha, (age === 0 ? 2.25 : 1.5) + extra);
    });
    drawBearingLabel(view, list[list.length - 1]);
  }
}

/** Linja slutter ved hørevidden: senderen må ligge et sted langs den. */
function drawBearing({ ctx, camera }: MapView, bearing: Bearing, alpha: number, width: number): void {
  const from = camera.toScreen(bearing.origin);
  const to = camera.toScreen(
    pointAlong(bearing.origin, bearing.angle, CONFIG.signals.receptionRange),
  );
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = ctx.fillStyle = signalColor(bearing.label);
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(from.x, from.y, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** Setter bokstaven så langt ute på linja som skjermen og kartet tillater. */
function drawBearingLabel(view: MapView, bearing: Bearing): void {
  const { ctx, camera, width, height } = view;
  const inset = 14;
  const a = camera.toScreen({ x: 0, y: 0 });
  const b = camera.toScreen({ x: CONFIG.world.width, y: CONFIG.world.height });
  for (let km = CONFIG.signals.receptionRange - 15; km > 0; km -= 10) {
    const p = camera.toScreen(pointAlong(bearing.origin, bearing.angle, km));
    const inside =
      p.x > Math.max(0, a.x) + inset &&
      p.x < Math.min(width, b.x) - inset &&
      p.y > Math.max(0, a.y) + inset &&
      p.y < Math.min(height, b.y) - inset;
    if (!inside) continue;
    drawBadge(ctx, p, bearing.label, signalColor(bearing.label));
    return;
  }
}

function drawBadge(ctx: CanvasRenderingContext2D, p: Point, text: string, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, p.x, p.y + 1);
}

function drawDepots({ ctx, camera }: MapView, state: GameState): void {
  for (const depot of state.depots) {
    if (!depot.discovered || depot.label === null) continue;
    const p = camera.toScreen(depot.position);
    const color = signalColor(depot.label);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x - 14, p.y - 14, 28, 28);
    // Bokstaven står i hjørnet, så den synes når skipet ligger ved depotet.
    drawBadge(ctx, { x: p.x + 14, y: p.y - 14 }, depot.label, color);
  }
}

function drawCourse({ ctx, camera }: MapView, state: GameState): void {
  const { position, destination, heading } = state.vessel;
  if (!destination) return;
  const total = distance(position, destination);
  const reachable = Math.min(total, remainingRange(state));
  const from = camera.toScreen(position);
  const limit = camera.toScreen(pointAlong(position, heading, reachable));
  const to = camera.toScreen(destination);
  ctx.lineWidth = 2.5;
  ctx.setLineDash([9, 5]);
  ctx.strokeStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(limit.x, limit.y);
  ctx.stroke();
  const color = reachable < total ? PALETTE.warning : PALETTE.ink;
  if (reachable < total) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(limit.x, limit.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(to.x - 7, to.y - 7);
  ctx.lineTo(to.x + 7, to.y + 7);
  ctx.moveTo(to.x + 7, to.y - 7);
  ctx.lineTo(to.x - 7, to.y + 7);
  ctx.stroke();
}

function drawVessel({ ctx, camera }: MapView, state: GameState): void {
  const p = camera.toScreen(state.vessel.position);
  ctx.save();
  ctx.translate(p.x, p.y);
  // Ringen er synsvidden: et depot inni den blir oppdaget.
  ctx.fillStyle = 'rgba(11, 58, 68, 0.1)';
  ctx.beginPath();
  ctx.arc(0, 0, CONFIG.depots.sightRange * camera.scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(state.vessel.heading);
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.bezierCurveTo(8, -6, 7, 4, 5, 12);
  ctx.lineTo(-5, 12);
  ctx.bezierCurveTo(-7, 4, -8, -6, 0, -15);
  ctx.fillStyle = PALETTE.ink;
  ctx.strokeStyle = PALETTE.chart;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = PALETTE.chart;
  ctx.fillRect(-2.5, 1, 5, 6);
  ctx.restore();
}
