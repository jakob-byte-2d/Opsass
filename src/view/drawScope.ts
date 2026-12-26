import { CONFIG } from '../sim/config';
import { bearingTo, distance, pointAlong, type Point } from '../sim/geometry';
import { intercept } from '../sim/codes';
import { heatSources } from '../sim/infrared';
import { radioClues, radioStrength } from '../sim/radio';
import { contacts, type World } from '../sim/world';
import { formatFrequency, formatShare } from './format';
import { PALETTE } from './palette';

const RINGS = 3;
/** Halen bak strålen, i grader. */
const TAIL = 50;
/** Eldre peilinger er tatt et annet sted, og vises bare på kartet. */
const LISTENING_MEMORY = 1800;
const O = { x: 0, y: 0 };

/** Radarbildet: skipet i midten og nord opp, som på kartet. Ekko blekner til neste runde. */
export function drawRadarScope(ctx: CanvasRenderingContext2D, size: number, world: World): void {
  const { range, degreesPerSecond } = CONFIG.radar;
  const { radar, vessel } = world;
  const radius = beginScope(ctx, size);
  ctx.strokeStyle = PALETTE.scopeLine;
  ctx.lineWidth = 1;
  for (let i = 1; i <= RINGS; i++) {
    circle(ctx, (radius * i) / RINGS);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.scopeText;
  ctx.font = '12px B612, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  for (let i = 1; i < RINGS; i++) {
    ctx.fillText(`${(range * i) / RINGS}`, 3, (-radius * i) / RINGS - 1);
  }

  if (radar.on) {
    ctx.fillStyle = PALETTE.beam;
    for (let i = 0; i < TAIL; i += 2) {
      ctx.globalAlpha = 0.35 * (1 - i / TAIL);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      const to = ((radar.beam - 90 - i) * Math.PI) / 180;
      ctx.arc(0, 0, radius, to - (2 * Math.PI) / 180, to);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawHeading(ctx, radius, vessel.heading);

  const round = 360 / degreesPerSecond;
  for (const contact of contacts(world)) {
    const miles = distance(vessel.position, contact.position);
    if (contact.lastEcho === null || miles > range) continue;
    const age = (world.time - contact.lastEcho) / round;
    const p = pointAlong(O, bearingTo(vessel.position, contact.position), (miles / range) * radius);
    ctx.globalAlpha = Math.max(0, 1 - age * 0.7);
    if (ctx.globalAlpha < 0.05) continue;
    ctx.fillStyle = PALETTE.beam;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Lyttebildet viser bare retning. Det har ingen ringer, for avstanden er ukjent. */
export function drawListeningScope(
  ctx: CanvasRenderingContext2D,
  size: number,
  world: World,
): void {
  const radius = beginScope(ctx, size);
  drawTicks(ctx, radius);
  drawHeading(ctx, radius, world.vessel.heading);

  ctx.strokeStyle = PALETTE.bearingOnDark;
  world.bearings.forEach((bearing, i) => {
    const age = (world.time - bearing.time) / LISTENING_MEMORY;
    if (age >= 1) return;
    ctx.globalAlpha = 1 - age * 0.8;
    ctx.lineWidth = i === world.bearings.length - 1 ? 5 : 2;
    ray(ctx, bearing.course, 14, radius - 14);
  });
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

export interface Aim {
  course: number;
  /** Fra 0 til 1, der 1 er så langt det går an å velge. */
  reach: number;
  color: string;
}

/** Siktet for missiler og droner: retning rundt skiva og avstanden som en strek utover. */
export function drawAimScope(
  ctx: CanvasRenderingContext2D,
  size: number,
  world: World,
  aim: Aim,
): void {
  const radius = beginScope(ctx, size);
  const { course, color } = aim;
  drawTicks(ctx, radius);
  drawHeading(ctx, radius, world.vessel.heading);
  const reach = aim.reach * (radius - 24);
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 4;
  ray(ctx, course, 0, reach);
  circle(ctx, 7, pointAlong(O, course, reach));
  ctx.fill();
  ctx.fillStyle = PALETTE.beam;
  circle(ctx, 8, pointAlong(O, course, radius - 11));
  ctx.fill();
  ctx.restore();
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

/** Klargjør en rund skive med origo i midten. Kalleren avslutter med `ctx.restore()`. */
function beginScope(ctx: CanvasRenderingContext2D, size: number): number {
  const radius = size / 2 - 2;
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
