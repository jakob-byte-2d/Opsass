import type { Point } from '../sim/geometry';

/** Et luftskip sett rett ovenfra, med baugen opp. Tegnet i piksler. */
const HULL = new Path2D('M0-25C8-22 10-9 9.5 0 9 10 4 18 1.5 24h-3C-4 18-9 10-9.5 0-10-9-8-22 0-25z');
const SHADED_SIDE = new Path2D('M3-25C6-8 5 10 0 25h12v-50z');
const FINS = new Path2D('M4 13l10 9v6L1.5 24h-3L-14 28v-6l10-9z');
const PODS = new Path2D('M12.5-9h5V4h-5zM8-4h6v2.5H8zM-17.5-9h5V4h-5zM-14-4h6v2.5h-6z');
const RIBS = new Path2D('M-12-7Q0-4 12-7M-12 0Q0 3 12 0M-12 7Q0 10 12 7M-12 14Q0 17 12 14');
const CABIN = new Path2D('M-2.6-6h5.2V8h-5.2z');

const LINE = '#0f0f0c';
const CREAM = '#e9e2c0';
const OWN = { hull: '#7d8058', side: '#5d6042' };
const STRANGER = { hull: '#b5341f', side: '#8a2616' };

export function drawAirship(ctx: CanvasRenderingContext2D, { x, y }: Point, heading: number, isOwn: boolean): void {
  const colors = isOwn ? OWN : STRANGER;
  const turn = (heading * Math.PI) / 180;
  ctx.save();
  // Skyggen på bakken viser at skipet flyr.
  ctx.translate(x + 13, y + 16);
  ctx.rotate(turn);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  for (const part of [HULL, FINS, PODS]) ctx.fill(part);
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.lineJoin = 'round';
  // En lys kant utenfor den mørke, så skipet synes mot alt.
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 4.5;
  for (const part of [PODS, FINS, HULL]) ctx.stroke(part);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1.8;
  ctx.fillStyle = LINE;
  ctx.fill(PODS);
  ctx.fillStyle = CREAM;
  ctx.fill(FINS);
  ctx.stroke(FINS);
  ctx.fillStyle = colors.hull;
  ctx.fill(HULL);
  ctx.save();
  ctx.clip(HULL);
  ctx.fillStyle = colors.side;
  ctx.fill(SHADED_SIDE);
  ctx.fillStyle = CREAM;
  ctx.fillRect(-12, -15, 24, 3);
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 0.7;
  ctx.stroke(RIBS);
  ctx.restore();
  ctx.fillStyle = LINE;
  ctx.fill(CABIN);
  ctx.stroke(HULL);
  ctx.restore();
}
