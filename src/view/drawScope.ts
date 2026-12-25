import { CONFIG } from '../sim/config';
import { bearingTo, distance, pointAlong } from '../sim/geometry';
import { contacts, type World } from '../sim/world';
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
  ctx.strokeStyle = PALETTE.scopeText;
  for (let degrees = 0; degrees < 360; degrees += 10) {
    const major = degrees % 30 === 0;
    ctx.lineWidth = major ? 2 : 1;
    ray(ctx, degrees, radius - (major ? 10 : 6), radius - 2);
  }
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

function circle(ctx: CanvasRenderingContext2D, radius: number): void {
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
}
