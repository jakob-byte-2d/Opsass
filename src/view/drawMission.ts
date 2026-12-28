import { knownSoldier } from '../sim/mission';
import type { World } from '../sim/world';
import { circle, shade } from './canvas';
import type { MapView } from './drawMap';
import { signPlace } from './facility';
import { PALETTE } from './palette';
import { drawSign, writeByHand } from './pencil';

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
  writeByHand(ctx, 'Missing soldier', p.x, p.y, PALETTE.nextPencil);
}

/** Basen, og soldaten når den er funnet. Det neste stedet spilleren skal til, er gult. */
export function drawMission({ ctx, camera }: MapView, world: World): void {
  const { base, aboardAt } = world.mission;
  drawSign(ctx, signPlace(camera, base, 'base'), {
    symbol: 'base',
    frame: 'diamond',
    color: aboardAt === null ? PALETTE.pencil : PALETTE.nextPencil,
    name: 'Base',
  });
  const soldier = knownSoldier(world);
  if (!soldier) return;
  drawSign(ctx, camera.toScreen(soldier), { symbol: 'soldier', frame: 'diamond', color: PALETTE.nextPencil, name: 'Soldier' });
}
