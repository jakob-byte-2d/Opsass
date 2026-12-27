import { CONFIG } from '../sim/config';
import { knownStations, type Station } from '../sim/stations';
import type { World } from '../sim/world';
import { circle, shade } from './canvas';
import type { MapView } from './drawMap';
import { beamGlow, drawEchoes } from './drawTools';
import { signPlace } from './facility';
import { PALETTE } from './palette';

const { allyRange, enemyRange } = CONFIG.stations;
/** En mast med parabol, i en rute på 24. */
const MAST = new Path2D('M12 13v8M7 21h10M5 5c0 6 4 9 10 9zM10 9l5-5');

/** Dekningen og bildet fra stasjonene spilleren kjenner. De vises i alle faner. */
export function drawCoverageOfStations(view: MapView, world: World): void {
  const { ctx, camera } = view;
  for (const { side, position, beam } of knownStations(world)) {
    const p = camera.toScreen(position);
    const isAlly = side === 'ally';
    const radius = (isAlly ? allyRange : enemyRange) * camera.scale;
    circle(ctx, radius, p);
    if (isAlly) {
      ctx.fillStyle = beamGlow(ctx, p, beam, 1, '125, 255, 184');
      ctx.fill();
    }
    ctx.strokeStyle = ctx.fillStyle = isAlly ? PALETTE.allyLine : PALETTE.danger;
    ctx.lineWidth = 2.5;
    if (!isAlly) ctx.setLineDash([8, 6]);
    if (isAlly) {
      ctx.globalAlpha = 0.6;
      ctx.stroke();
    } else shade(ctx, 0.6);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  drawEchoes(view, world, true);
}

export function drawStations(view: MapView, world: World): void {
  for (const station of knownStations(world)) drawMast(view, station);
}

function drawMast({ ctx, camera }: MapView, { side, position }: Station): void {
  const p = signPlace(camera, position, 'station');
  ctx.save();
  ctx.translate(p.x, p.y);
  // Firkantet, så den skiller seg fra depotene.
  ctx.beginPath();
  ctx.roundRect(-13, -13, 26, 26, 4);
  ctx.fillStyle = side === 'ally' ? PALETTE.ally : PALETTE.danger;
  ctx.strokeStyle = PALETTE.paper;
  ctx.lineWidth = 2.5;
  ctx.fill();
  ctx.stroke();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.scale(0.8, 0.8);
  ctx.translate(-12, -12);
  ctx.stroke(MAST);
  ctx.restore();
}
