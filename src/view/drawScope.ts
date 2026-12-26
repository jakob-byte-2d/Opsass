import { CONFIG } from '../sim/config';
import { pointAlong, turnBetween, type Point } from '../sim/geometry';
import { intercept } from '../sim/codes';
import { heatSources } from '../sim/infrared';
import { radioClues, radioStrength } from '../sim/radio';
import { knownThreats } from '../sim/threats';
import type { World } from '../sim/world';
import { formatCourse, formatFrequency, formatShare } from './format';
import { PALETTE } from './palette';

/** Avstand mellom ringene på radaren. */
const RADAR_RING = 4;
/** Halve bredden på et ekko, i grader. */
const ECHO_HALF = 4;
/** Halen bak strålen, i grader. */
const TAIL = 50;
const O = { x: 0, y: 0 };

/** Radarskjermen: skipet i midten og nord opp. Et ekko lyser der det var, og falmer. */
export function drawRadarScope(ctx: CanvasRenderingContext2D, size: number, world: World): void {
  const { range, echoSeconds, sectorWidth } = CONFIG.radar;
  const { radar, vessel, echoes } = world;
  const radius = beginScope(ctx, size);
  drawRings(ctx, radius, range, RADAR_RING);
  drawTicks(ctx, radius);
  drawQuarters(ctx, radius);
  drawHeading(ctx, radius, vessel.heading);

  const { on: hasSector, course } = radar.sector;
  if (hasSector) {
    ctx.strokeStyle = PALETTE.beam;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ray(ctx, course - sectorWidth / 2, 0, radius);
    ray(ctx, course + sectorWidth / 2, 0, radius);
  }
  if (radar.on) {
    ctx.fillStyle = PALETTE.beam;
    for (let i = 0; i < TAIL; i += 2) {
      const at = radar.beam - i * radar.direction;
      if (hasSector && Math.abs(turnBetween(course, at)) > sectorWidth / 2) break;
      ctx.globalAlpha = 0.3 * (1 - i / TAIL);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, toRadians(at - 1), toRadians(at + 1));
      ctx.fill();
    }
  }

  // Strålen er bred, så et ekko blir en bue som er lengre jo lenger ut det ligger.
  ctx.strokeStyle = PALETTE.beam;
  ctx.lineWidth = 3.5;
  for (const echo of echoes) {
    ctx.globalAlpha = Math.max(0, 1 - (world.time - echo.time) / echoSeconds) ** 2;
    const at = Math.max(3, (echo.miles / range) * radius);
    ctx.beginPath();
    ctx.arc(0, 0, at, toRadians(echo.course - ECHO_HALF), toRadians(echo.course + ECHO_HALF));
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Lyttebildet: skipet i midten og nord opp. En peiling gir bare retning, så linja er like lang som
 * hørevidden. Gamle linjer begynner der skipet var da, så spilleren kan se hvor de krysser.
 */
export function drawListeningScope(
  ctx: CanvasRenderingContext2D,
  size: number,
  world: World,
  showOld: boolean,
): void {
  const radius = beginScope(ctx, size);
  const { exposureRange } = CONFIG.radar;
  const scale = radius / exposureRange;
  drawRings(ctx, radius, exposureRange, 8);
  drawTicks(ctx, radius);
  drawHeading(ctx, radius, world.vessel.heading);
  circle(ctx, radius - 12);
  ctx.clip();

  const here = world.vessel.position;
  ctx.strokeStyle = PALETTE.bearingOnDark;
  world.bearings.forEach((bearing, i) => {
    const newest = i === world.bearings.length - 1;
    if (!newest && !showOld) return;
    const from = {
      x: (bearing.origin.x - here.x) * scale,
      y: (bearing.origin.y - here.y) * scale,
    };
    const to = pointAlong(from, bearing.course, radius);
    ctx.globalAlpha = 1 - 0.75 * ((world.time - bearing.time) / CONFIG.listening.keepSeconds);
    ctx.lineWidth = newest ? 4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  });
  // Søkeren i et missil på vei høres også.
  ctx.globalAlpha = 1;
  ctx.strokeStyle = PALETTE.dangerOnDark;
  ctx.lineWidth = 4;
  for (const { heard } of knownThreats(world)) if (heard !== null) ray(ctx, heard, 0, radius);
  ctx.restore();
}

/** Vinkelen på skalaen for en frekvens. Bunnen av skiva er åpen, så endene ikke møtes. */
const { minFrequency, maxFrequency } = CONFIG.radio;
const BAND_ANGLE = 150;

export function frequencyToAngle(frequency: number): number {
  const part = (frequency - minFrequency) / (maxFrequency - minFrequency);
  return (part * 2 - 1) * BAND_ANGLE;
}

export function angleToFrequency(angle: number): number {
  const part = (Math.max(-BAND_ANGLE, Math.min(BAND_ANGLE, angle)) / BAND_ANGLE + 1) / 2;
  return minFrequency + part * (maxFrequency - minFrequency);
}

/** Radioskiva: skala rundt, valgt frekvens i midten og signalstyrken som fem søyler. */
export function drawRadioDial(ctx: CanvasRenderingContext2D, size: number, world: World): void {
  const radius = beginScope(ctx, size);
  const { frequency } = world.radio;
  ctx.strokeStyle = PALETTE.scopeText;
  ctx.fillStyle = PALETTE.scopeText;
  ctx.font = '13px B612, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let mark = minFrequency; mark <= maxFrequency; mark += 500) {
    const major = mark % 1000 === 0;
    const angle = frequencyToAngle(mark);
    ctx.lineWidth = major ? 2 : 1;
    ray(ctx, angle, radius - (major ? 12 : 7), radius - 2);
    if (!major) continue;
    const at = pointAlong(O, angle, radius - 22);
    ctx.fillText(`${mark / 1000}`, at.x, at.y);
  }
  // Frekvenser spilleren har fått melding på, er lette å finne tilbake til.
  ctx.fillStyle = PALETTE.radioOnDark;
  for (const clue of radioClues(world)) {
    const at = pointAlong(O, frequencyToAngle(clue.frequency), radius - 5);
    circle(ctx, 4, at);
    ctx.fill();
  }
  const message = intercept(world);
  if (message) {
    ctx.fillStyle = PALETTE.dangerOnDark;
    circle(ctx, 4, pointAlong(O, frequencyToAngle(message.frequency), radius - 5));
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.beam;
  ctx.lineWidth = 4;
  ray(ctx, frequencyToAngle(frequency), radius - 32, radius - 4);

  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 26px B612, system-ui, sans-serif';
  ctx.fillText(formatFrequency(frequency), 0, -8);
  ctx.font = '12px B612, system-ui, sans-serif';
  ctx.fillText('MHz', 0, 13);
  const bars = Math.round(radioStrength(world) * 5);
  for (let i = 0; i < 5; i++) {
    const height = 5 + i * 3;
    ctx.fillStyle = i < bars ? PALETTE.radioOnDark : PALETTE.scopeLine;
    ctx.fillRect(-24 + i * 10, 42 - height, 7, height);
  }
  ctx.restore();
}

/** Infrarødt ser bare en sektor. Styrken vises som størrelse, for avstanden er ukjent. */
export function drawInfraredScope(ctx: CanvasRenderingContext2D, size: number, world: World): void {
  const radius = beginScope(ctx, size);
  const { course } = world.infrared;
  const half = CONFIG.infrared.fieldOfView / 2;
  ctx.fillStyle = PALETTE.scopeLine;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, radius, toRadians(course - half), toRadians(course + half));
  ctx.fill();
  drawTicks(ctx, radius);
  drawHeading(ctx, radius, world.vessel.heading);
  for (const source of heatSources(world)) {
    const at = pointAlong(O, source.course, radius * 0.66);
    const glow = 9 + source.strength * 24;
    const gradient = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, glow);
    gradient.addColorStop(0, PALETTE.text);
    gradient.addColorStop(0.35, PALETTE.heatOnDark);
    gradient.addColorStop(1, 'rgba(255, 138, 76, 0)');
    ctx.fillStyle = gradient;
    circle(ctx, glow, at);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.beam;
  circle(ctx, 8, pointAlong(O, course, radius - 11));
  ctx.fill();
  ctx.restore();
}

/** Siktet for missiler: retning, der søket begynner, og feltet det dekker. */
export function drawLauncherScope(ctx: CanvasRenderingContext2D, size: number, world: World): void {
  const { maxSeekFrom, seekLength, seekerRange, seekerField } = CONFIG.missiles;
  const { course, seekFrom } = world.launcher;
  const radius = beginScope(ctx, size);
  const range = maxSeekFrom + seekLength + seekerRange;
  const scale = radius / range;
  drawRings(ctx, radius, range, 10);
  drawTicks(ctx, radius);
  drawHeading(ctx, radius, world.vessel.heading);

  // Feltet er kjeglen til søkeren, dratt fra der søket begynner til der det slutter.
  const start = pointAlong(O, course, seekFrom * scale);
  const end = pointAlong(O, course, (seekFrom + seekLength) * scale);
  const reach = seekerRange * scale;
  const half = seekerField / 2;
  const right = pointAlong(start, course + half, reach);
  ctx.strokeStyle = ctx.fillStyle = PALETTE.dangerOnDark;
  ctx.lineWidth = 2;
  ray(ctx, course, 0, seekFrom * scale);
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.arc(end.x, end.y, reach, toRadians(course - half), toRadians(course + half));
  ctx.lineTo(right.x, right.y);
  ctx.closePath();
  shade(ctx);

  for (const missile of world.missiles) drawPlaced(ctx, missile.position, world, scale, radius);
  drawHandle(ctx, radius, course);
  ctx.restore();
}

/** Siktet for droner: retning, målet og det dronen ser når den er framme. */
export function drawDroneScope(ctx: CanvasRenderingContext2D, size: number, world: World): void {
  const { maxDistance, sightRange } = CONFIG.drones;
  const { course, distance, out } = world.hangar;
  const radius = beginScope(ctx, size);
  const range = maxDistance + sightRange;
  const scale = radius / range;
  drawRings(ctx, radius, range, 20);
  drawTicks(ctx, radius);
  drawHeading(ctx, radius, world.vessel.heading);
  ctx.strokeStyle = ctx.fillStyle = PALETTE.droneOnDark;
  ctx.lineWidth = 2;
  ray(ctx, course, 0, distance * scale);
  circle(ctx, sightRange * scale, pointAlong(O, course, distance * scale));
  shade(ctx);
  for (const drone of out) drawPlaced(ctx, drone.position, world, scale, radius);
  drawHandle(ctx, radius, course);
  ctx.restore();
}

function shade(ctx: CanvasRenderingContext2D): void {
  ctx.globalAlpha = 0.35;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
}

/** En prikk der noe er i forhold til skipet. */
function drawPlaced(
  ctx: CanvasRenderingContext2D,
  position: Point,
  world: World,
  scale: number,
  radius: number,
): void {
  const here = world.vessel.position;
  const at = { x: (position.x - here.x) * scale, y: (position.y - here.y) * scale };
  if (Math.hypot(at.x, at.y) > radius) return;
  circle(ctx, 4, at);
  ctx.fill();
}

/** Knappen langs kanten som spilleren drar i. */
function drawHandle(ctx: CanvasRenderingContext2D, radius: number, course: number): void {
  ctx.fillStyle = PALETTE.beam;
  circle(ctx, 8, pointAlong(O, course, radius - 11));
  ctx.fill();
}

/** Avstandsringer med tall nordover fra midten. */
function drawRings(ctx: CanvasRenderingContext2D, radius: number, range: number, step: number): void {
  ctx.strokeStyle = PALETTE.scopeLine;
  ctx.fillStyle = PALETTE.scopeText;
  ctx.lineWidth = 1;
  ctx.font = '11px B612, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  for (let miles = step; miles < range * 0.9; miles += step) {
    const at = (miles / range) * radius;
    circle(ctx, at);
    ctx.stroke();
    ctx.fillText(`${miles}`, 3, -at - 1);
  }
}

/** Kursen i de fire himmelretningene, innenfor strekene langs kanten. */
function drawQuarters(ctx: CanvasRenderingContext2D, radius: number): void {
  ctx.fillStyle = PALETTE.scopeText;
  ctx.font = '10px B612, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const course of [90, 180, 270]) {
    const at = pointAlong(O, course, radius - 21);
    ctx.fillText(formatCourse(course), at.x, at.y);
  }
}

/** Ladingen som en bue rundt skiva. */
export function drawJammerGauge(ctx: CanvasRenderingContext2D, size: number, world: World): void {
  const radius = beginScope(ctx, size);
  const { on, charge } = world.jammer;
  ctx.lineWidth = 14;
  ctx.strokeStyle = PALETTE.scopeLine;
  circle(ctx, radius - 16);
  ctx.stroke();
  ctx.strokeStyle = on ? PALETTE.beam : PALETTE.jammerOnDark;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 16, toRadians(0), toRadians(360 * charge));
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 26px B612, system-ui, sans-serif';
  ctx.fillText(formatShare(charge), 0, -8);
  ctx.fillStyle = PALETTE.scopeText;
  ctx.font = '13px B612, system-ui, sans-serif';
  ctx.fillText('lading', 0, 14);
  ctx.restore();
}

/** Lerretet måler vinkler fra øst, kursene fra nord. */
function toRadians(course: number): number {
  return ((course - 90) * Math.PI) / 180;
}

function drawTicks(ctx: CanvasRenderingContext2D, radius: number): void {
  ctx.strokeStyle = PALETTE.scopeText;
  for (let degrees = 0; degrees < 360; degrees += 10) {
    const major = degrees % 30 === 0;
    ctx.lineWidth = major ? 2 : 1;
    ray(ctx, degrees, radius - (major ? 10 : 6), radius - 2);
  }
}

/** Radien til skiva når lerretet er `size` bredt. */
export function scopeRadius(size: number): number {
  return size / 2 - 2;
}

/** Klargjør en rund skive med origo i midten. Kalleren avslutter med `ctx.restore()`. */
function beginScope(ctx: CanvasRenderingContext2D, size: number): number {
  const radius = scopeRadius(size);
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);
  circle(ctx, radius);
  ctx.fillStyle = PALETTE.scope;
  ctx.fill();
  return radius;
}

function drawHeading(ctx: CanvasRenderingContext2D, radius: number, heading: number): void {
  ctx.strokeStyle = PALETTE.courseOnDark;
  ctx.lineWidth = 2;
  ray(ctx, heading, 0, radius);
}

function ray(ctx: CanvasRenderingContext2D, course: number, from: number, to: number): void {
  const [a, b] = [pointAlong(O, course, from), pointAlong(O, course, to)];
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function circle(ctx: CanvasRenderingContext2D, radius: number, center: Point = O): void {
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
}
