import type { Upgrade } from '../sim/upgrades';
import type { Depot } from '../sim/world';
import type { MapView } from './drawMap';
import { signPlace } from './facility';
import { FONT, PALETTE } from './palette';
import { UPGRADE_NAMES } from './tools';

/** Tegnene er laget i en rute på 24, som i en ikonfil. */
const ICONS: Record<Upgrade, Path2D> = {
  // En antenne med bølger inn fra begge sider.
  listening: new Path2D('M12 11v10M8 21h8M8 7a5 5 0 0 0 0 8M16 7a5 5 0 0 1 0 8M4.5 4a9.5 9.5 0 0 0 0 14M19.5 4a9.5 9.5 0 0 1 0 14'),
  // Varme som stiger.
  infrared: new Path2D('M6 20c-3-5 3-7 0-16M12 20c-3-5 3-7 0-16M18 20c-3-5 3-7 0-16'),
  // En skjerm med stråle.
  radar: new Path2D('M21 12a9 9 0 1 1-9-9M12 12l7-7M16 12a4 4 0 1 1-4-4'),
  missile: new Path2D('M12 2c3 3 3 6 3 13H9c0-7 0-10 3-13zM9 13l-4 6 4-1M15 13l4 6-4-1M12 18v4'),
  // Fire rotorer.
  drone: new Path2D('M7 7l10 10M17 7L7 17M8 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0M8 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0'),
  // To løp.
  guns: new Path2D('M8 14V3M16 14V3M5 14h14v7H5z'),
  // Et skjold.
  hull: new Path2D('M12 2l8 3v6c0 6-4 9-8 11-4-2-8-5-8-11V5z'),
};
const RADIUS = 15;

/** Et depot med tegn og navn for det det gir. Et depot skipet har vært ved, er svakt og uten navn. */
export function drawDepot({ ctx, camera }: MapView, { position, upgrade, visited }: Depot): void {
  const p = signPlace(camera, position, 'depot');
  ctx.save();
  ctx.globalAlpha = visited ? 0.5 : 1;
  ctx.translate(p.x, p.y);
  ctx.beginPath();
  ctx.arc(0, 0, RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = visited ? PALETTE.paper : PALETTE.ink;
  ctx.strokeStyle = visited ? PALETTE.ink : PALETTE.paper;
  ctx.lineWidth = 2.5;
  ctx.fill();
  ctx.stroke();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.save();
  ctx.scale(0.75, 0.75);
  ctx.translate(-12, -12);
  ctx.strokeStyle = visited ? PALETTE.ink : PALETTE.beam;
  ctx.stroke(ICONS[upgrade]);
  ctx.restore();
  if (!visited) {
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.strokeStyle = PALETTE.ink;
    ctx.fillStyle = PALETTE.paper;
    ctx.lineWidth = 3;
    ctx.strokeText(UPGRADE_NAMES[upgrade], 0, RADIUS + 4);
    ctx.fillText(UPGRADE_NAMES[upgrade], 0, RADIUS + 4);
  }
  ctx.restore();
}
