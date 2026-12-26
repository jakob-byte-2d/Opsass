import { CONFIG } from '../sim/config';
import { pointAlong } from '../sim/geometry';
import { infraredCourse } from '../sim/infrared';
import type { World } from '../sim/world';
import { circle, ray, shade, traceSeekField, wedge } from './canvas';
import type { MapView } from './drawMap';
import { PALETTE } from './palette';

/** Instrumentene som har noe å vise på kartet. */
export type Aim =
  | 'radar'
  | 'listening'
  | 'infrared'
  | 'weapons'
  | 'drone'
  | 'jammer';

/** Hva kartet viser mens hvert panel er oppe. Styring har kursstripa. */
const PANELS: Record<string, Aim | undefined> = {
  'panel-radar': 'radar',
  'panel-listening': 'listening',
  'panel-infrared': 'infrared',
  'panel-weapons': 'weapons',
  'panel-drones': 'drone',
  'panel-jammer': 'jammer',
};

export function aimOf(panel: string): Aim | null {
  return PANELS[panel] ?? null;
}

/** Så svakt vises det når spilleren ikke stiller inn noe. */
const FAINT = 0.45;

const COLORS: Record<Aim, string> = {
  radar: PALETTE.radar,
  listening: PALETTE.bearing,
  infrared: PALETTE.heat,
  weapons: PALETTE.danger,
  drone: PALETTE.drone,
  jammer: PALETTE.jammer,
};

/** Så langt fra skipet når siktet, i nautiske mil. Null når det ikke har noen fast avstand. */
export function aimReach(aim: Aim, world: World): number | null {
  const { radar, launcher, hangar } = world;
  const { infrared, missiles, drones, jammer } = CONFIG;
  if (aim === 'listening') return null;
  if (aim === 'radar') return radar.reach;
  if (aim === 'infrared') return infrared.vesselRange;
  if (aim === 'weapons') return launcher.seekFrom + missiles.seekLength + missiles.seekerRange;
  if (aim === 'jammer') return jammer.range;
  return hangar.distance + drones.sightRange;
}

/** Det instrumentet dekker eller peker på. Svakt, og tydelig mens spilleren stiller det inn. */
export function drawAim({ ctx, camera, isAiming }: MapView, world: World, aim: Aim): void {
  const strength = isAiming ? 1 : FAINT;
  const here = camera.toScreen(world.vessel.position);
  const { scale } = camera;
  ctx.strokeStyle = ctx.fillStyle = COLORS[aim];
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = strength;
  ctx.lineJoin = 'round';
  if (aim === 'radar') {
    const { reach, sector } = world.radar;
    if (sector.on) wedge(ctx, here, reach * scale, sector.course, CONFIG.radar.sectorWidth);
    else circle(ctx, reach * scale, here);
    shade(ctx, strength);
  } else if (aim === 'jammer') {
    circle(ctx, CONFIG.jammer.range * scale, here);
    shade(ctx, strength);
  } else if (aim === 'listening') {
    // En peiling gjelder fra der skipet var da den ble målt.
    const last = world.bearings.at(-1);
    const length = CONFIG.radar.exposureRange * scale;
    if (last) ray(ctx, last.course, 0, length, camera.toScreen(last.origin));
  } else if (aim === 'infrared') {
    const { vesselRange, depotRange, fieldOfView } = CONFIG.infrared;
    const course = infraredCourse(world);
    // Den ytre buen gjelder skip, og den indre depoter.
    wedge(ctx, here, vesselRange * scale, course, fieldOfView);
    shade(ctx, strength);
    wedge(ctx, here, depotRange * scale, course, fieldOfView);
    ctx.stroke();
  } else if (aim === 'weapons') {
    const { course, seekFrom } = world.launcher;
    ray(ctx, course, 0, seekFrom * scale, here);
    traceSeekField(ctx, here, course, seekFrom, scale);
    shade(ctx, strength);
    // Kanonene dekker en ring rundt skipet.
    ctx.strokeStyle = ctx.fillStyle = PALETTE.ink;
    circle(ctx, CONFIG.guns.range * scale, here);
    shade(ctx, strength);
  } else {
    const { course, distance } = world.hangar;
    ray(ctx, course, 0, distance * scale, here);
    circle(ctx, CONFIG.drones.sightRange * scale, pointAlong(here, course, distance * scale));
    shade(ctx, strength);
  }
  ctx.globalAlpha = 1;
}
