import type { Point } from '../sim/geometry';
import { hash, ROOF_TONES, TREE_TONES, type Box, type Building, type Tree } from './city';

/** Hus, trær og høybaner slik de ser ut på et svart-hvitt flyfoto. Lyset kommer fra nordvest. */

const ROOFS = [160, 142, 170, 128, 136];
const CROWNS = [58, 74, 92, 110, 122];
const MOSS = [88, 70, 106];
/** Så langt når skyggen mot øst og syd for hver mil huset er høyt. */
export const SHADOW = { x: 0.55, y: 0.42 };
/** Så mye av sørveggen synes, for hver mil huset er høyt. */
const LEAN = 0.3;
/** Under så mange piksler per mil tegnes husene uten detaljer. */
export const DETAILED = 12;
/** Så mange utgaver er det av hver trekrone. */
const SHAPES = 4;

/** Gråtoner med et svakt, varmt skjær, som et gammelt fotografi. */
export function grey(brightness: number): [number, number, number] {
  return [brightness * 1.02, brightness * 0.99, brightness * 0.92];
}

export function tone(brightness: number, alpha = 1): string {
  return `rgb(${grey(brightness).map(Math.round).join(' ')} / ${alpha})`;
}

const SHADE = tone(10, 0.55);
const LIGHT = tone(215, 0.28);
const WALL = tone(66);
const DARK_WALL = tone(44);
const EDGE = tone(225, 0.4);
const roofs = ROOFS.slice(0, ROOF_TONES).map((each) => tone(each));
const moss = MOSS.map((each) => tone(each));

/** Skyggene er én form, så de ikke blir mørkere der naboer overlapper. */
export function drawBuildingShadows(ctx: CanvasRenderingContext2D, buildings: readonly Building[]): void {
  ctx.fillStyle = SHADE;
  ctx.beginPath();
  for (const building of buildings) {
    const { x, y, width, height, kind } = building;
    const [dx, dy] = [height * SHADOW.x, height * SHADOW.y];
    if (kind === 'ring' || kind === 'dome') {
      ctx.moveTo(x + dx + width / 2, y + dy);
      ctx.arc(x + dx, y + dy, width / 2, 0, Math.PI * 2);
      continue;
    }
    const base = corners(building);
    // Ett felt per side holder, for alle går samme vei rundt etter `clockwise`.
    base.forEach((a, i) => {
      const b = base[(i + 1) % 4];
      trace(ctx, clockwise([a, b, { x: b.x + dx, y: b.y + dy }, { x: a.x + dx, y: a.y + dy }]));
    });
    trace(ctx, base.map((p) => ({ x: p.x + dx, y: p.y + dy })));
  }
  ctx.fill();
}

export function drawBuilding(ctx: CanvasRenderingContext2D, building: Building, scale: number): void {
  if (scale < DETAILED) {
    fill(ctx, corners(building), roofs[building.tone]);
    return;
  }
  if (building.kind === 'ring' || building.kind === 'dome') drawRound(ctx, building, scale);
  else drawBlock(ctx, building, scale);
}

function drawBlock(ctx: CanvasRenderingContext2D, building: Building, scale: number): void {
  const { x, y, width, depth, angle, height, tone: roof, id, kind } = building;
  const rise = height * LEAN;
  const base = corners(building);
  const top = base.map((p) => ({ x: p.x, y: p.y - rise }));
  base.forEach((a, i) => {
    const b = base[(i + 1) % 4];
    if ((a.y + b.y) / 2 < y) return;
    fill(ctx, [a, b, top[(i + 1) % 4], top[i]], i === 2 ? WALL : DARK_WALL);
    drawWindows(ctx, a, b, rise, scale);
  });

  // På noen tak har et hjørne rast.
  const isBroken = kind === 'box' && hash(id, 3, 44) < 0.22;
  const outline = isBroken ? [top[0], between(top[0], top[1], 0.55), between(top[0], top[2], 0.56), between(top[1], top[2], 0.45), top[2], top[3]] : top;
  if (isBroken) fill(ctx, top, DARK_WALL);
  fill(ctx, outline, kind === 'solar' ? tone(70) : roofs[roof]);
  ctx.save();
  ctx.clip();
  ctx.translate(x, y - rise);
  ctx.save();
  ctx.rotate(angle);
  if (kind === 'solar') {
    ctx.strokeStyle = tone(150, 0.8);
    ctx.lineWidth = Math.max(1 / scale, 0.02);
    ctx.beginPath();
    for (let i = -4; i <= 4; i++) {
      ctx.moveTo((i / 9) * width, -depth / 2);
      ctx.lineTo((i / 9) * width, depth / 2);
      if (i % 2) continue;
      ctx.moveTo(-width / 2, (i / 9) * depth);
      ctx.lineTo(width / 2, (i / 9) * depth);
    }
    ctx.stroke();
  } else {
    // Et hus på taket, og en landingsplass på noen av de store.
    ctx.fillStyle = WALL;
    ctx.fillRect((hash(id, 6, 44) - 0.72) * 0.45 * width, (hash(id, 7, 44) - 0.72) * 0.45 * depth, width * 0.2, depth * 0.2);
    if (width > 0.5 && hash(id, 8, 44) < 0.2) {
      ctx.strokeStyle = tone(220, 0.8);
      ctx.lineWidth = Math.max(1 / scale, 0.025);
      ctx.beginPath();
      ctx.arc(width * 0.2, depth * 0.2, width * 0.18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
  drawMoss(ctx, building, width * 0.42, width * 0.24, kind === 'solar' ? 2 : 4);
  ctx.restore();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = Math.max(0.8 / scale, 0.01);
  ctx.beginPath();
  trace(ctx, outline);
  ctx.stroke();
}

/** Ringformede blokker med skog i midten, og drivhuskupler der glasset er knust. */
function drawRound(ctx: CanvasRenderingContext2D, building: Building, scale: number): void {
  const { x, y, width, height, tone: roof, id, kind } = building;
  const [radius, rise] = [width / 2, height * LEAN];
  const spokes = kind === 'ring' ? 16 : 8;
  ctx.save();
  ctx.translate(x, y - rise);
  ctx.fillStyle = WALL;
  ctx.beginPath();
  ctx.arc(0, rise, radius, 0, Math.PI);
  ctx.arc(0, 0, radius, Math.PI, 0);
  ctx.fill();
  disc(ctx, radius, kind === 'ring' ? roofs[roof] : tone(130));
  if (kind === 'ring') disc(ctx, radius * 0.56, DARK_WALL);
  ctx.strokeStyle = kind === 'ring' ? tone(50, 0.6) : tone(228);
  ctx.lineWidth = Math.max(1 / scale, radius * 0.045);
  ctx.beginPath();
  for (let i = 0; i < spokes; i++) {
    const turn = (i / spokes) * Math.PI * 2;
    const from = kind === 'ring' ? radius * 0.58 : 0;
    ctx.moveTo(Math.cos(turn) * from, Math.sin(turn) * from);
    ctx.lineTo(Math.cos(turn) * radius, Math.sin(turn) * radius);
  }
  if (kind === 'dome') {
    for (const share of [0.35, 0.7, 1]) {
      ctx.moveTo(radius * share, 0);
      ctx.arc(0, 0, radius * share, 0, Math.PI * 2);
    }
  }
  ctx.stroke();
  const hole = hash(id, 2, 44) * 6;
  if (kind === 'dome') {
    ctx.fillStyle = tone(16);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius * 0.98, hole, hole + 1.6);
    ctx.fill();
  } else drawMoss(ctx, building, radius * 0.8, radius * 0.26, 4);
  for (let i = 0; i < 5; i++) {
    const turn = kind === 'dome' ? hole + 0.2 + i * 0.3 : hash(id, i + 20, 44) * 6.3;
    const away = radius * (kind === 'dome' ? 0.65 : 0.3 * hash(id, i + 30, 44));
    drawTree(ctx, { x: Math.cos(turn) * away, y: Math.sin(turn) * away, radius: radius * 0.24, tone: i, shape: hash(id, i + 40, 44) }, scale);
  }
  ctx.restore();
}

function drawWindows(ctx: CanvasRenderingContext2D, a: Point, b: Point, rise: number, scale: number): void {
  const rows = Math.floor(rise / 0.05);
  if (0.05 * scale < 3 || rows < 1) return;
  const columns = Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 0.06);
  ctx.fillStyle = tone(16, 0.7);
  for (let column = 0; column < columns; column++) {
    const { x, y } = between(a, b, (column + 0.5) / columns);
    for (let row = 0; row < rows; row++) ctx.fillRect(x - 0.012, y - ((row + 0.6) / rows) * rise - 0.012, 0.024, 0.026);
  }
}

/** Planter på taket, som regel ute ved kanten. */
function drawMoss(ctx: CanvasRenderingContext2D, { id }: Building, away: number, size: number, count: number): void {
  for (let i = 0; i < count; i++) {
    if (hash(id, i + 70, 44) < 0.35) continue;
    const turn = hash(id, i + 80, 44) * 6.3;
    const radius = size * (0.6 + 0.8 * hash(id, i + 100, 44));
    const distance = away * (0.6 + 0.6 * hash(id, i + 90, 44));
    const [x, y] = [Math.cos(turn) * distance, Math.sin(turn) * distance];
    ctx.fillStyle = moss[i % 3];
    leafy(ctx, x, y, radius, id + i);
    ctx.fillStyle = LIGHT;
    leafy(ctx, x - radius * 0.2, y - radius * 0.25, radius * 0.4, id + i);
  }
}

/** En flis har tusenvis av trær, så kronene tegnes én gang i hver størrelse og kopieres. */
const crowns = new Map<string, HTMLCanvasElement>();

export function drawTree(ctx: CanvasRenderingContext2D, { x, y, radius, tone: shade, shape }: Tree, scale: number): void {
  const size = 2 ** Math.max(2, Math.min(7, Math.ceil(Math.log2(radius * scale))));
  const version = Math.floor(shape * SHAPES);
  const key = `${size}:${shade}:${version}`;
  let crown = crowns.get(key);
  if (!crown) {
    crown = paintCrown(size, shade % TREE_TONES, version);
    crowns.set(key, crown);
  }
  // Lerretet er tre ganger så bredt som radien til hver side av stammen.
  ctx.drawImage(crown, x - radius * 1.5, y - radius * 1.5, radius * 3, radius * 3);
}

function paintCrown(size: number, shade: number, version: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * 3;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(size, size);
  ctx.translate(1.5, 1.5);
  ctx.fillStyle = SHADE;
  leafy(ctx, 0.35, 0.35, 0.95, version);
  ctx.fillStyle = tone(18);
  leafy(ctx, 0.1, 0.12, 1, version);
  ctx.fillStyle = tone(CROWNS[shade]);
  leafy(ctx, 0, 0, 0.96, version);
  ctx.fillStyle = LIGHT;
  leafy(ctx, -0.27, -0.29, 0.52, version + 9);
  return canvas;
}

/** Høybanene ligger over trærne, med skygge under. */
export function drawRails(ctx: CanvasRenderingContext2D, pieces: readonly Point[][], box: Box, scale: number): void {
  const isNear = ({ x, y }: Point) => x > box.left && x < box.right && y > box.top && y < box.bottom;
  const near = pieces.filter((piece) => piece.some(isNear));
  const width = Math.max(0.24, 2.5 / scale);
  ctx.lineJoin = 'round';
  for (const [shift, share, color] of [[0.18, 1, SHADE], [0.05, 1.1, tone(70)], [0, 1, tone(172)], [0, 0.1, tone(112)]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width * share;
    ctx.beginPath();
    for (const piece of near) piece.forEach(({ x, y }, i) => (i ? ctx.lineTo(x + shift, y + shift) : ctx.moveTo(x + shift, y + shift)));
    ctx.stroke();
  }
}

/** Hjørnene i grunnflaten, med klokka. */
function corners({ x, y, width, depth, angle }: Building): Point[] {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => ({
    x: x + ((u * width) / 2) * cos - ((v * depth) / 2) * sin,
    y: y + ((u * width) / 2) * sin + ((v * depth) / 2) * cos,
  }));
}

function clockwise(points: Point[]): Point[] {
  const area = points.reduce((sum, p, i) => {
    const q = points[(i + 1) % points.length];
    return sum + p.x * q.y - q.x * p.y;
  }, 0);
  return area < 0 ? points.reverse() : points;
}

function between(a: Point, b: Point, share: number): Point {
  return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share };
}

/** Legger til en lukket form i banen som er i gang. */
function trace(ctx: CanvasRenderingContext2D, points: readonly Point[]): void {
  points.forEach(({ x, y }, i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

function fill(ctx: CanvasRenderingContext2D, points: readonly Point[], color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  trace(ctx, points);
  ctx.fill();
}

function disc(ctx: CanvasRenderingContext2D, radius: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
}

/** En ujevn, bladete form. */
export function leafy(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, version: number): void {
  const lobes = 14;
  ctx.beginPath();
  for (let i = 0; i < lobes; i++) {
    const turn = (i / lobes) * Math.PI * 2;
    const reach = radius * (i % 2 ? 1.05 : 0.84 + 0.1 * hash(i, version, 3));
    ctx.lineTo(x + Math.cos(turn) * reach, y + Math.sin(turn) * reach);
  }
  ctx.closePath();
  ctx.fill();
}
