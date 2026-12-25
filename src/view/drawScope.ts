import { CONFIG } from '../sim/config';
import { bearingTo, distance, pointAlong } from '../sim/geometry';
import { contacts, type World } from '../sim/world';
import { PALETTE } from './palette';

const RINGS = 3;
/** Halen bak strålen, i grader. */
const TAIL = 50;
const O = { x: 0, y: 0 };

/** Radarbildet: skipet i midten og nord opp, som på kartet. Ekko blekner til neste runde. */
export function drawScope(ctx: CanvasRenderingContext2D, size: number, world: World): void {
  const { range, degreesPerSecond } = CONFIG.radar;
  const { radar, vessel } = world;
  const radius = size / 2 - 2;
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);

  circle(ctx, radius);
  ctx.fillStyle = PALETTE.scope;
  ctx.fill();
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

  ctx.strokeStyle = PALETTE.courseOnDark;
  ctx.lineWidth = 2;
  const tip = pointAlong(O, vessel.heading, radius);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();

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

function circle(ctx: CanvasRenderingContext2D, radius: number): void {
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
}
