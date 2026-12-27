import { CONFIG } from '../sim/config';
import type { World } from '../sim/world';
import type { MapView } from './drawMap';

/** Sløret lages i en brøkdel av størrelsen, for kanten er uansett myk. */
const SHRINK = 4;
const VEIL = 'rgba(17, 17, 15, 0.52)';
const EDGE = 'rgba(243, 239, 223, 0.35)';
/** Kanten er myk mellom disse delene av synsvidden. */
const SOFT = { from: 0.88, to: 1.08 };

let sheet: HTMLCanvasElement | null = null;

/** Demper bildet der verken skipet eller dronene ser. Instrumentene og tegnene tegnes over, så de er like klare overalt. */
export function drawVeil({ ctx, camera, width, height }: MapView, { vessel, hangar }: World): void {
  sheet ??= document.createElement('canvas');
  const [columns, rows] = [Math.ceil(width / SHRINK), Math.ceil(height / SHRINK)];
  if (sheet.width !== columns || sheet.height !== rows) [sheet.width, sheet.height] = [columns, rows];
  const veil = sheet.getContext('2d')!;
  veil.globalCompositeOperation = 'copy';
  veil.fillStyle = VEIL;
  veil.fillRect(0, 0, columns, rows);
  veil.globalCompositeOperation = 'destination-out';
  const eyes = [
    { position: vessel.position, miles: CONFIG.stranger.sightRange },
    ...hangar.out.map(({ position }) => ({ position, miles: CONFIG.drones.sightRange })),
  ].map(({ position, miles }) => ({ ...camera.toScreen(position), radius: miles * camera.scale }));
  for (const { x, y, radius } of eyes) {
    const [u, v, reach] = [x / SHRINK, y / SHRINK, (radius * SOFT.to) / SHRINK];
    const hole = veil.createRadialGradient(u, v, (reach * SOFT.from) / SOFT.to, u, v, reach);
    hole.addColorStop(0, '#000');
    hole.addColorStop(1, 'rgba(0, 0, 0, 0)');
    veil.fillStyle = hole;
    veil.fillRect(u - reach, v - reach, reach * 2, reach * 2);
  }
  ctx.drawImage(sheet, 0, 0, columns * SHRINK, rows * SHRINK);
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1;
  for (const { x, y, radius } of eyes) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
}
