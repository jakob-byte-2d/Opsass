import { CONFIG } from '../sim/config';
import { pointAlong } from '../sim/geometry';
import { cellCorner } from '../sim/grid';
import { infraredCourse } from '../sim/infrared';
import { radioClues } from '../sim/radio';
import type { World } from '../sim/world';
import { circle, ray, shade, traceSeekField, wedge } from './canvas';
import type { MapView } from './drawMap';
import { PALETTE } from './palette';

/** Instrumentene som har noe å vise på kartet. */
export type Aim =
  | 'radar'
  | 'listening'
  | 'radio'
  | 'infrared'
  | 'missile'
  | 'guns'
  | 'drone'
  | 'jammer';

/** Hva kartet viser mens hvert panel er oppe. Styring har kursstripa. */
const PANELS: Record<string, Aim | undefined> = {
  'panel-radar': 'radar',
  'panel-listening': 'listening',
  'panel-radio': 'radio',
  'panel-infrared': 'infrared',
  'panel-missiles': 'missile',
  'panel-guns': 'guns',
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
  radio: PALETTE.radio,
  infrared: PALETTE.heat,
  missile: PALETTE.danger,
  guns: PALETTE.ink,
  drone: PALETTE.drone,
  jammer: PALETTE.jammer,
};

/** Så langt fra skipet når siktet, i nautiske mil. Null når det ikke har noen fast avstand. */
export function aimReach(aim: Aim, world: World): number | null {
  const { radar, launcher, hangar } = world;
  const { infrared, missiles, guns, drones, jammer } = CONFIG;
  if (aim === 'listening') return null;
  if (aim === 'radio') return clueReach(world);
  if (aim === 'radar') return radar.reach;
  if (aim === 'infrared') return infrared.vesselRange;
  if (aim === 'missile') return launcher.seekFrom + missiles.seekLength + missiles.seekerRange;
  if (aim === 'guns') return guns.range;
  if (aim === 'jammer') return jammer.range;
  return hangar.distance + drones.sightRange;
}

/** Langt nok til at alle rutene og stripene fra radioen er med. */
function clueReach(world: World): number | null {
  const here = world.vessel.position;
  const { cellSize } = CONFIG.grid;
  const miles = radioClues(world).map(({ column, row }) => {
    const corner = cellCorner({ column: column ?? 0, row: row ?? 0 });
    const x = column === null ? 0 : corner.x + cellSize / 2 - here.x;
    const y = row === null ? 0 : corner.y + cellSize / 2 - here.y;
    return Math.hypot(x, y) + cellSize / 2;
  });
  return miles.length === 0 ? null : Math.max(...miles);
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
  } else if (aim === 'radio') {
    const { cells } = CONFIG.grid;
    // Med bare kolonnen eller raden kjent blir det en hel stripe.
    for (const { column, row } of radioClues(world)) {
      const from = camera.toScreen(cellCorner({ column: column ?? 0, row: row ?? 0 }));
      const to = camera.toScreen(
        cellCorner({ column: (column ?? cells - 1) + 1, row: (row ?? cells - 1) + 1 }),
      );
      ctx.beginPath();
      ctx.rect(from.x, from.y, to.x - from.x, to.y - from.y);
      shade(ctx, strength);
    }
  } else if (aim === 'infrared') {
    const { vesselRange, depotRange, fieldOfView } = CONFIG.infrared;
    const course = infraredCourse(world);
    // Den ytre buen gjelder skip, og den indre depoter.
    wedge(ctx, here, vesselRange * scale, course, fieldOfView);
    shade(ctx, strength);
    wedge(ctx, here, depotRange * scale, course, fieldOfView);
    ctx.stroke();
  } else if (aim === 'missile') {
    const { course, seekFrom } = world.launcher;
    ray(ctx, course, 0, seekFrom * scale, here);
    traceSeekField(ctx, here, course, seekFrom, scale);
    shade(ctx, strength);
  } else if (aim === 'guns') {
    const { range, spread } = CONFIG.guns;
    // De fleste granatene går innenfor to standardavvik.
    wedge(ctx, here, range * scale, world.guns.course, spread * 4);
    shade(ctx, strength);
  } else {
    const { course, distance } = world.hangar;
    ray(ctx, course, 0, distance * scale, here);
    circle(ctx, CONFIG.drones.sightRange * scale, pointAlong(here, course, distance * scale));
    shade(ctx, strength);
  }
  ctx.globalAlpha = 1;
}
