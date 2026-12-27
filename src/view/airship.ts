import type { Point } from '../sim/geometry';

/**
 * Et tenkt framtidsskip bygget som militært utstyr fra 1940-tallet: et pansret skrog som holdes oppe av
 * fire rotorer i ringer, med naglede plater, kanontårn, glassnese og striper. Sett rett ovenfra med
 * baugen opp, og tegnet i piksler.
 */
const HULL = new Path2D('M0-36C4-35 6.5-30 7-23L9-12 9 12 6 27 3.5 34h-7L-6 27-9 12-9-12-7-23C-6.5-30-4-35 0-36z');
const SHADED_SIDE = new Path2D('M3-37V36H12V-37z');
/** Vingene bærer rotorene. */
const WINGS = new Path2D('M8-17L20-13V-5L8-3zM8 5l12 3v8L8 19zM-8-17L-20-13V-5L-8-3zM-8 5l-12 3v8L-8 19z');
const FINS = new Path2D('M5 25l9 6v7l-10-3zM-5 25l-9 6v7l10-3z');
const ROTORS = [[20, -10], [-20, -10], [20, 13], [-20, 13]] as const;
const ROTOR = 8.5;
/** Skjøtene mellom platene. */
const SEAMS = new Path2D('M-10-20H10M-10-7H10M-10 8H10M-10 20H10M-5-20V20M5-20V20');
const NOSE = new Path2D('M0-34C3-33 4.6-29 5-24H-5C-4.6-29-3-33 0-34z');
const NOSE_FRAMES = new Path2D('M0-34v10M-4.6-28h9.2');
const BRIDGE = new Path2D('M-3.6-3.5L-2-6h4l1.6 2.5V5h-7.2z');
const EXHAUST = new Path2D('M-4.5 33h3v4h-3zM1.5 33h3v4h-3z');

const LINE = '#0f0f0c';
const CREAM = '#e9e2c0';
const STEEL = '#8f8d80';
const GLASS = '#b9d0cf';
const OWN = { hull: '#7d8058', side: '#565a3b', wing: '#6a6e49' };
const STRANGER = { hull: '#b5341f', side: '#7f2212', wing: '#982a18' };

/** Skipet blir litt mindre når kartet zoomes ut, så det ikke dekker alt rundt. `scale` er piksler per nautisk mil. */
export function drawAirship(ctx: CanvasRenderingContext2D, { x, y }: Point, heading: number, isOwn: boolean, scale: number): void {
  const size = Math.min(1, 0.45 + scale * 0.028);
  const colors = isOwn ? OWN : STRANGER;
  const turn = (heading * Math.PI) / 180;
  ctx.save();
  // Skyggen på bakken viser at skipet flyr.
  ctx.translate(x + 14 * size, y + 18 * size);
  ctx.rotate(turn);
  ctx.scale(size, size);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  for (const part of [HULL, WINGS, FINS]) ctx.fill(part);
  for (const at of ROTORS) disc(ctx, at, ROTOR);
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(size, size);
  ctx.lineJoin = 'round';
  // En lys kant utenfor den mørke, så skipet synes mot alt.
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 4;
  for (const part of [WINGS, FINS, HULL]) ctx.stroke(part);
  ctx.fillStyle = CREAM;
  for (const at of ROTORS) disc(ctx, at, ROTOR + 2);

  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1.4;
  ctx.fillStyle = LINE;
  ctx.fill(EXHAUST);
  ctx.fillStyle = colors.wing;
  for (const part of [WINGS, FINS]) {
    ctx.fill(part);
    ctx.stroke(part);
  }
  drawStripes(ctx);
  for (const at of ROTORS) drawRotor(ctx, at, colors.wing);

  ctx.fillStyle = colors.hull;
  ctx.fill(HULL);
  ctx.save();
  ctx.clip(HULL);
  ctx.fillStyle = colors.side;
  ctx.fill(SHADED_SIDE);
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 0.6;
  ctx.stroke(SEAMS);
  ctx.restore();
  ctx.lineWidth = 1.4;
  ctx.stroke(HULL);

  ctx.fillStyle = GLASS;
  ctx.fill(NOSE);
  ctx.lineWidth = 0.8;
  ctx.stroke(NOSE);
  ctx.stroke(NOSE_FRAMES);
  ctx.fillStyle = STEEL;
  ctx.fill(BRIDGE);
  ctx.stroke(BRIDGE);
  ctx.fillStyle = LINE;
  ctx.fillRect(-2.2, -4.6, 4.4, 1.6);
  drawTurret(ctx, -14, -1);
  drawTurret(ctx, 15, 1);
  ctx.restore();
}

/** Svarte og lyse striper over vingene, som på fly under invasjoner. */
function drawStripes(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.clip(WINGS);
  for (const side of [-1, 1]) {
    for (const [away, color] of [[9, CREAM], [10.6, LINE], [12.2, CREAM]] as const) {
      ctx.fillStyle = color;
      ctx.fillRect(side * away - 0.8, -20, 1.6, 42);
    }
  }
  ctx.restore();
}

/** En rotor i en pansret ring, med gule tupper på bladene. */
function drawRotor(ctx: CanvasRenderingContext2D, at: readonly [number, number], ring: string): void {
  ctx.fillStyle = LINE;
  disc(ctx, at, ROTOR);
  ctx.save();
  ctx.translate(at[0], at[1]);
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.fillStyle = STEEL;
    ctx.fillRect(-0.9, -6, 1.8, 6);
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(-0.9, -6, 1.8, 1.5);
  }
  ctx.fillStyle = CREAM;
  disc(ctx, [0, 0], 1.5);
  ctx.beginPath();
  ctx.arc(0, 0, ROTOR - 1, 0, Math.PI * 2);
  ctx.strokeStyle = ring;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, ROTOR, 0, Math.PI * 2);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.restore();
}

/** Et tårn med to løp, mot baugen (-1) eller hekken (1). */
function drawTurret(ctx: CanvasRenderingContext2D, y: number, way: -1 | 1): void {
  ctx.fillStyle = LINE;
  for (const x of [-1.9, 0.7]) ctx.fillRect(x, Math.min(y, y + way * 9), 1.2, 9);
  disc(ctx, [0, y], 4.4);
  ctx.fillStyle = STEEL;
  disc(ctx, [0, y], 3.3);
}

function disc(ctx: CanvasRenderingContext2D, [x, y]: readonly [number, number], radius: number): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}
