import { CONFIG } from '../sim/config';
import { knownStations, type Station } from '../sim/stations';
import type { World } from '../sim/world';
import { circle, shade } from './canvas';
import type { MapView } from './drawMap';
import { beamGlow, drawEchoes } from './drawTools';
import { signPlace } from './facility';
import { PALETTE } from './palette';
import { drawSign } from './pencil';

const { allyRange, enemyRange } = CONFIG.stations;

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

/** Firkantet, så den skiller seg fra depotene. */
function drawMast({ ctx, camera }: MapView, { side, position }: Station): void {
  drawSign(ctx, signPlace(camera, position, 'station'), {
    symbol: 'mast',
    frame: 'square',
    color: side === 'ally' ? PALETTE.allyPencil : PALETTE.enemyPencil,
  });
}
