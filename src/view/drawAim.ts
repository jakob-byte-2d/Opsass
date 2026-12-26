import { CONFIG } from '../sim/config';
import { pointAlong } from '../sim/geometry';
import type { World } from '../sim/world';
import { circle, ray, shade, traceSeekField, wedge } from './canvas';
import type { MapView } from './drawMap';
import { PALETTE } from './palette';

/** Instrumentene som kan siktes inn. */
export type Aim = 'radar' | 'infrared' | 'missile' | 'guns' | 'drone';

const COLORS: Record<Aim, string> = {
  radar: PALETTE.radar,
  infrared: PALETTE.heat,
  missile: PALETTE.danger,
  guns: PALETTE.ink,
  drone: PALETTE.drone,
};

/** Så langt fra skipet når siktet, i nautiske mil. */
export function aimReach(aim: Aim, { radar, launcher, hangar }: World): number {
  const { infrared, missiles, guns, drones } = CONFIG;
  if (aim === 'radar') return radar.reach;
  if (aim === 'infrared') return infrared.vesselRange;
  if (aim === 'missile') return launcher.seekFrom + missiles.seekLength + missiles.seekerRange;
  if (aim === 'guns') return guns.range;
  return hangar.distance + drones.sightRange;
}

/** Området instrumentet dekker, lagt på landskapet mens spilleren stiller det inn. */
export function drawAim({ ctx, camera }: MapView, world: World, aim: Aim): void {
  const here = camera.toScreen(world.vessel.position);
  const { scale } = camera;
  ctx.strokeStyle = ctx.fillStyle = COLORS[aim];
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  if (aim === 'radar') {
    const { reach, sector } = world.radar;
    if (sector.on) wedge(ctx, here, reach * scale, sector.course, CONFIG.radar.sectorWidth);
    else circle(ctx, reach * scale, here);
    shade(ctx);
  } else if (aim === 'infrared') {
    const { vesselRange, depotRange, fieldOfView } = CONFIG.infrared;
    const { course } = world.infrared;
    // Den ytre buen gjelder skip, og den indre depoter.
    wedge(ctx, here, vesselRange * scale, course, fieldOfView);
    shade(ctx);
    wedge(ctx, here, depotRange * scale, course, fieldOfView);
    ctx.stroke();
  } else if (aim === 'missile') {
    const { course, seekFrom } = world.launcher;
    ray(ctx, course, 0, seekFrom * scale, here);
    traceSeekField(ctx, here, course, seekFrom, scale);
    shade(ctx);
  } else if (aim === 'guns') {
    const { range, spread } = CONFIG.guns;
    // De fleste granatene går innenfor to standardavvik.
    wedge(ctx, here, range * scale, world.guns.course, spread * 4);
    shade(ctx);
  } else {
    const { course, distance } = world.hangar;
    ray(ctx, course, 0, distance * scale, here);
    circle(ctx, CONFIG.drones.sightRange * scale, pointAlong(here, course, distance * scale));
    shade(ctx);
  }
}
