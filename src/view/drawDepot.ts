import type { Depot } from '../sim/world';
import type { MapView } from './drawMap';
import { signPlace } from './facility';
import { PALETTE } from './palette';
import { drawSign } from './pencil';
import { UPGRADE_NAMES } from './tools';

/** Et depot med tegn og navn for det det gir. Et depot skipet har vært ved, er strøket ut og uten navn. */
export function drawDepot({ ctx, camera }: MapView, { position, upgrade, visited }: Depot): void {
  drawSign(ctx, signPlace(camera, position, 'depot'), {
    symbol: upgrade,
    frame: 'round',
    color: visited ? PALETTE.pencilUsed : PALETTE.pencil,
    name: visited ? undefined : UPGRADE_NAMES[upgrade],
    struck: visited,
  });
}
