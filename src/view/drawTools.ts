import { CONFIG } from '../sim/config';
import { pointAlong, type Point } from '../sim/geometry';
import { heatSources, infraredCourse } from '../sim/infrared';
import { hangarCourse } from '../sim/drones';
import { launcherCourse } from '../sim/missiles';
import { sectorCourse } from '../sim/radar';
import { knownThreats } from '../sim/threats';
import type { World } from '../sim/world';
import { circle, ray, shade, toRadians, traceSeekField, wedge } from './canvas';
import type { MapView } from './drawMap';
import { PALETTE } from './palette';
import type { Tool } from './tools';

/** Så svakt vises et sikte når spilleren ikke stiller det inn. */
const FAINT = 0.45;
/** Halve bredden på et ekko, i grader. */
const ECHO_HALF = 4;
/** Et ekko nær skipet må fortsatt være stort nok til å se, i piksler. */
const ECHO_MIN = 7;
/** Halen bak radarstrålen, i grader. */
const TAIL = 50;
/** Bredden på strålen mot en varmekilde, i grader. */
const HEAT_WIDTH = 12;

const COLORS: Record<Tool, string> = {
  radar: PALETTE.radar,
  infrared: PALETTE.heat,
  missile: PALETTE.danger,
  drone: PALETTE.drone,
};

/** Siktene til verktøyene i den åpne fanen, og det sensorene viser akkurat nå. */
export function drawTools(view: MapView, world: World): void {
  const { tools } = view;
  for (const tool of tools) drawCoverage(view, world, tool);
  if (tools.includes('radar')) drawBeam(view, world);
  if (tools.includes('infrared')) drawHeat(view, world);
  // Lyttingen har ikke noe sikte, og vises sammen med de andre sensorene.
  if (tools.includes('radar')) {
    drawBearings(view, world);
    drawEchoes(view, world);
  }
  if (tools.includes('missile')) drawGunRange(view, world);
}

/** Det verktøyet dekker eller sikter på. */
function drawCoverage({ ctx, camera, adjusted }: MapView, world: World, tool: Tool): void {
  const strength = adjusted === tool ? 1 : FAINT;
  const here = camera.toScreen(world.vessel.position);
  const { scale } = camera;
  ctx.strokeStyle = ctx.fillStyle = COLORS[tool];
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = strength;
  ctx.lineJoin = 'round';
  if (tool === 'radar') traceRadar(ctx, here, world, scale);
  else if (tool === 'infrared') {
    const { vesselRange, depotRange, fieldOfView } = CONFIG.infrared;
    const course = infraredCourse(world);
    // Den ytre buen gjelder skip, og den indre depoter.
    wedge(ctx, here, depotRange * scale, course, fieldOfView);
    ctx.stroke();
    wedge(ctx, here, vesselRange * scale, course, fieldOfView);
  } else if (tool === 'missile') {
    const course = launcherCourse(world);
    const { seekFrom } = world.launcher;
    ray(ctx, course, 0, seekFrom * scale, here);
    traceSeekField(ctx, here, course, seekFrom, scale);
  } else {
    const course = hangarCourse(world);
    const { distance } = world.hangar;
    ray(ctx, course, 0, distance * scale, here);
    circle(ctx, CONFIG.drones.sightRange * scale, pointAlong(here, course, distance * scale));
  }
  shade(ctx, strength);
  ctx.globalAlpha = 1;
}

/** Kanonene dekker en ring rundt skipet. */
function drawGunRange({ ctx, camera }: MapView, world: World): void {
  ctx.strokeStyle = ctx.fillStyle = PALETTE.ink;
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = FAINT;
  circle(ctx, CONFIG.guns.range * camera.scale, camera.toScreen(world.vessel.position));
  shade(ctx, FAINT);
  ctx.globalAlpha = 1;
}

/** Hele runden, eller bare sektoren. */
function traceRadar(ctx: CanvasRenderingContext2D, here: Point, world: World, scale: number): void {
  const { reach, sector } = world.radar;
  if (sector.on) wedge(ctx, here, reach * scale, sectorCourse(world), CONFIG.radar.sectorWidth);
  else circle(ctx, reach * scale, here);
}

/** Radarstrålen med en hale som viser hvilken vei den går. */
function drawBeam({ ctx, camera }: MapView, world: World): void {
  const { radar, vessel } = world;
  if (!radar.on) return;
  const here = camera.toScreen(vessel.position);
  const glow = ctx.createConicGradient(toRadians(radar.beam), here.x, here.y);
  const clear = 'rgba(255, 210, 62, 0)';
  const bright = 'rgba(255, 210, 62, 0.6)';
  const tail = TAIL / 360;
  if (radar.direction === 1) {
    glow.addColorStop(0, clear);
    glow.addColorStop(1 - tail, clear);
    glow.addColorStop(1, bright);
  } else {
    glow.addColorStop(0, bright);
    glow.addColorStop(tail, clear);
    glow.addColorStop(1, clear);
  }
  ctx.fillStyle = glow;
  traceRadar(ctx, here, world, camera.scale);
  ctx.fill();
}

/** Et ekko er en bue der målet var da strålen traff. Den falmer. */
function drawEchoes({ ctx, camera }: MapView, world: World): void {
  ctx.lineCap = 'round';
  for (const { origin, course, miles, time } of world.echoes) {
    const from = camera.toScreen(origin);
    const radius = Math.max(1, miles * camera.scale);
    const half = Math.max((ECHO_HALF * Math.PI) / 180, Math.min(1, ECHO_MIN / radius));
    const at = toRadians(course);
    ctx.globalAlpha = Math.max(0, 1 - (world.time - time) / CONFIG.radar.echoSeconds);
    ctx.beginPath();
    ctx.arc(from.x, from.y, radius, at - half, at + half);
    // Mørk kant, så gult synes mot landskapet.
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = PALETTE.beam;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  ctx.globalAlpha = 1;
}

/** Varme gir bare retning. Strålen er like lang uansett, og sterkere varme gir sterkere farge. */
function drawHeat({ ctx, camera }: MapView, world: World): void {
  const here = camera.toScreen(world.vessel.position);
  const length = CONFIG.infrared.vesselRange * camera.scale;
  for (const { course, strength } of heatSources(world)) {
    const glow = ctx.createRadialGradient(here.x, here.y, 0, here.x, here.y, length);
    glow.addColorStop(0, 'rgba(217, 72, 15, 0.95)');
    glow.addColorStop(1, 'rgba(217, 72, 15, 0.15)');
    ctx.fillStyle = glow;
    ctx.globalAlpha = 0.35 + 0.65 * strength;
    wedge(ctx, here, length, course, HEAT_WIDTH);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** En peiling gir bare retning, og gjelder fra der skipet var da den ble målt. */
function drawBearings({ ctx, camera }: MapView, world: World): void {
  const length = CONFIG.radar.exposureRange * camera.scale;
  ctx.strokeStyle = PALETTE.bearing;
  world.bearings.forEach(({ origin, course, time }, i) => {
    const newest = i === world.bearings.length - 1;
    ctx.globalAlpha = 1 - 0.75 * ((world.time - time) / CONFIG.listening.keepSeconds);
    ctx.lineWidth = newest ? 4 : 1.5;
    ray(ctx, course, 0, length, camera.toScreen(origin));
  });
  // Søkeren i et missil på vei høres også.
  ctx.globalAlpha = 1;
  ctx.strokeStyle = PALETTE.danger;
  ctx.lineWidth = 4;
  const here = camera.toScreen(world.vessel.position);
  for (const { heard } of knownThreats(world)) if (heard !== null) ray(ctx, heard, 0, length, here);
}
