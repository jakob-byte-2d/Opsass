import type { Upgrade } from '../sim/upgrades';
import type { Point } from '../sim/geometry';
import { HAND_FONT, PALETTE } from './palette';

/**
 * Tegnene på kartet er skrevet rett på flyfotoet med fettblyant: ujevne strøk med korn i.
 * Hvert tegn tegnes én gang til et eget lerret, med skyggen, så kartet bare trenger å kopiere det.
 */

/** Strøkene i en rute på 32. */
const SYMBOLS = {
  // En peileramme på fot.
  listening: ['M16 3a8 8 0 1 1-1 0', 'M16 19v9', 'M9 28h14'],
  // En varmesøker med stråler.
  infrared: ['M4 10l9-3v14l-9-3z', 'M17 14h11', 'M17 9l10-5', 'M17 19l10 5'],
  // En parabol på fot.
  radar: ['M8 4c-3 9 3 17 12 18', 'M8 4l12 18', 'M14 13l9-7', 'M13 21l-4 7h12'],
  missile: ['M16 2c-5 6-5 12-4 22h8c1-10 1-16-4-22', 'M12 17l-5 8 5-1', 'M20 17l5 8-5-1'],
  // Et lite speiderfly ovenfra.
  drone: ['M16 3v24', 'M2 14l14-3 14 3', 'M10 27h12'],
  // To løp på en sokkel.
  guns: ['M12 17L25 3', 'M17 20L30 7', 'M9 14l12 8', 'M14 19l-6 9h14l-5-7'],
  // Et skjold.
  hull: ['M16 3l11 4c0 11-1 17-11 22C6 24 5 18 5 7l11-4', 'M16 6v20'],
  // En hangar med port.
  base: ['M3 27C2 9 9 6 16 6s14 3 13 21', 'M2 27h28', 'M11 27v-9h10v9'],
  // Hjelm og skuldre.
  soldier: ['M6 13C6 1 26 1 26 13', 'M3 14h26', 'M10 15c0 11 12 11 12 0', 'M5 30c2-7 20-7 22 0'],
  // En radarmast som sender.
  mast: ['M16 7L9 29', 'M16 7l7 22', 'M12 19l9 5', 'M10 3c-4 3-4 7 0 10', 'M22 3c4 3 4 7 0 10'],
} satisfies Record<Upgrade | 'base' | 'soldier' | 'mast', string[]>;
type SymbolName = keyof typeof SYMBOLS;

/** Rammene i en rute på 60. Strøket går litt forbi der det begynte, som for hånd. */
const FRAMES = {
  round: 'M46 14C28 1 8 14 9 30s18 24 33 16S52 14 36 9',
  square: 'M12 11l37 1-1 36-36 1 1-39',
  diamond: 'M30 5l24 25-24 25L6 30 31 4',
  triangle: 'M30 8l22 40H8L31 7',
};
type Frame = keyof typeof FRAMES;

interface Stroke {
  path: string;
  /** Størrelsen på ruta strøket er tegnet i, og hvor stor den blir på skjermen. */
  box: number;
  size: number;
  width: number;
}

/** Størrelsen på lerretet til et tegn, og hvor mange piksler det har per CSS-piksel. */
const SIDE = 64;
const DENSITY = 3;
const DOT: Stroke = { path: 'M29 30l2 .5', box: 60, size: 60, width: 3.2 };
const STRUCK: Stroke = { path: 'M4 52L56 8', box: 60, size: 56, width: 2.4 };
const CROSS = ['M8 9l45 43', 'M52 7L9 53'];

const drawn = new Map<string, HTMLCanvasElement>();
const ruler = document.createElementNS('http://www.w3.org/2000/svg', 'path');

export interface Sign {
  symbol: SymbolName;
  frame: Frame;
  color: string;
  name?: string;
  /** Et sted skipet er ferdig med, er strøket ut. */
  struck?: boolean;
}

/** Et sted på kartet, med navnet under. */
export function drawSign(ctx: CanvasRenderingContext2D, at: Point, { symbol, frame, color, name, struck }: Sign): void {
  const strokes: Stroke[] = [
    { path: FRAMES[frame], box: 60, size: 46, width: 2.2 },
    ...SYMBOLS[symbol].map((path) => ({ path, box: 32, size: 20.5, width: 2 })),
  ];
  if (struck) strokes.push(STRUCK);
  stamp(ctx, at, `${frame} ${symbol} ${struck}`, color, strokes, true);
  if (name) writeByHand(ctx, name, at.x, at.y + 28, color);
}

/** En av spillerens egne markeringer. Formen er tegnet to ganger, så den skiller seg fra stedene. */
export function drawPencilMark(ctx: CanvasRenderingContext2D, at: Point, frame: Frame): void {
  const twice = [30, 27].map((size) => ({ path: FRAMES[frame], box: 60, size, width: 2.2 }));
  stamp(ctx, at, `mark ${frame}`, PALETTE.mark, [...twice, DOT]);
}

export function drawCross(ctx: CanvasRenderingContext2D, at: Point): void {
  stamp(ctx, at, 'cross', PALETTE.enemyPencil, CROSS.map((path) => ({ path, box: 60, size: 22, width: 3 })));
}

/** Store bokstaver for hånd, lyse nok til å leses på bildet. */
export function writeByHand(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string): void {
  ctx.font = `17px ${HAND_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = PALETTE.ink;
  ctx.fillStyle = color;
  ctx.strokeText(text.toUpperCase(), x, y);
  ctx.fillText(text.toUpperCase(), x, y);
}

function stamp(ctx: CanvasRenderingContext2D, { x, y }: Point, name: string, color: string, strokes: Stroke[], dim = false): void {
  const key = `${name} ${color}`;
  let image = drawn.get(key);
  if (!image) drawn.set(key, (image = shaded(waxed(name, color, strokes), dim ? strokes[0] : null)));
  ctx.drawImage(image, x - SIDE / 2, y - SIDE / 2, SIDE, SIDE);
}

/** Tegner strøkene med ujevn hånd og voksete korn. Samme navn gir samme strøk. */
function waxed(name: string, color: string, strokes: Stroke[]): HTMLCanvasElement {
  const [canvas, ctx] = blank();
  const random = scatter(name);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (const stroke of strokes) drawByHand(ctx, stroke, random);
  // Kornene i papiret tar ikke voksen.
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < SIDE * SIDE * 0.7; i++) {
    ctx.fillStyle = `rgba(0, 0, 0, ${0.2 + random() * 0.45})`;
    ctx.fillRect(random() * SIDE, random() * SIDE, 0.3 + random() * 0.5, 0.3 + random() * 0.4);
  }
  return canvas;
}

function drawByHand(ctx: CanvasRenderingContext2D, { path, box, size, width }: Stroke, random: () => number): void {
  const scale = size / box;
  const [a, b] = [random() * 6, random() * 6];
  const [swayX, swayY] = [0.35 + random() * 0.3, 0.35 + random() * 0.3];
  ruler.setAttribute('d', path);
  const length = ruler.getTotalLength();
  let last: Point | null = null;
  for (let at = 0; at <= length; at += 0.6 / scale) {
    const p = ruler.getPointAtLength(at);
    const gone = at * scale;
    const next = {
      x: (p.x - box / 2) * scale + SIDE / 2 + Math.sin(gone * 0.17 + a) * swayX,
      y: (p.y - box / 2) * scale + SIDE / 2 + Math.sin(gone * 0.14 + b) * swayY,
    };
    if (last) {
      ctx.lineWidth = width * (0.85 + 0.22 * Math.sin(gone * 0.21 + b));
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(next.x, next.y);
      ctx.stroke();
    }
    last = next;
  }
}

/** Mørkner bildet rundt strøkene og inne i rammen, så de synes mot lyse tak og andre tegn. */
function shaded(strokes: HTMLCanvasElement, frame: Stroke | null): HTMLCanvasElement {
  const [canvas, ctx] = blank();
  if (frame) {
    const scale = frame.size / frame.box;
    ctx.save();
    ctx.translate((SIDE - frame.size) / 2, (SIDE - frame.size) / 2);
    ctx.scale(scale, scale);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = PALETTE.ink;
    ctx.fill(new Path2D(frame.path));
    ctx.restore();
  }
  ctx.shadowColor = PALETTE.ink;
  for (const blur of [6, 3, 1.5]) {
    ctx.shadowBlur = blur * DENSITY;
    ctx.drawImage(strokes, 0, 0, SIDE, SIDE);
  }
  return canvas;
}

function blank(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIDE * DENSITY;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(DENSITY, DENSITY);
  return [canvas, ctx];
}

/** Tilfeldige tall fra 0 til 1, like for samme navn. Bare til utseendet. */
function scatter(name: string): () => number {
  let state = [...name].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 99991, 7) + 1;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}
