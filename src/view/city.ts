import type { Point } from '../sim/geometry';

/**
 * Byen jungelen har overtatt: elver, bydeler, ruiner og trær. Alt regnes ut fra frøet og stedet, så
 * to fliser som møtes, er enige om hva som står på skjøten. Den er bare til å se på, og påvirker
 * ikke spillet. Mål er i nautiske mil, og husene er mye større enn i virkeligheten for å synes.
 */

export interface Building {
  x: number;
  y: number;
  width: number;
  depth: number;
  /** Radianer. */
  angle: number;
  height: number;
  /** Hvilken takfarge. */
  tone: number;
  /** Frøet til skadene og plantene på dette huset. */
  id: number;
  kind: 'box' | 'ring' | 'dome' | 'solar';
}

export interface Tree {
  x: number;
  y: number;
  radius: number;
  tone: number;
  shape: number;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const TREE_TONES = 5;
export const ROOF_TONES = 5;
/** Tettheten i skogen når kartet er nært nok til å vise den. */
export const TREE_SPACING = 0.24;
/** Over dette er det by. */
const URBAN = 0.44;
const DISTRICT = 15;
const BLOCK = 1.25;
/** Høybanene går så langt fra midten av kartet. */
const RAIL_END = 110;
const RAIL_STEP = 0.2;

/** Fra 0 til 1. */
export function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 144269);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 1911520717);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function noise(x: number, y: number, seed: number): number {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const u = smooth(x - column);
  const v = smooth(y - row);
  const top = mix(hash(column, row, seed), hash(column + 1, row, seed), u);
  const bottom = mix(hash(column, row + 1, seed), hash(column + 1, row + 1, seed), u);
  return mix(top, bottom, v);
}

/** Flere lag med støy, der hvert er halvparten så sterkt og dobbelt så fint. Fra 0 til 1. */
export function layered(x: number, y: number, seed: number, layers = 3): number {
  let sum = 0;
  let total = 0;
  let weight = 1;
  for (let i = 0; i < layers; i++) {
    sum += weight * noise(x, y, seed + i * 31);
    total += weight;
    weight /= 2;
    x *= 2.1;
    y *= 2.1;
  }
  return sum / total;
}

export class City {
  /** Hvert frø gir sin egen by. */
  private readonly s: number;

  constructor(seed: number) {
    this.s = (seed % 100003) + 1;
  }

  /** Omtrent hvor langt inne på land stedet er. Under 0 er det vann. */
  land(x: number, y: number): number {
    const { s } = this;
    const phase = s % 97;
    const wobble = (layered(x / 1.3, y / 1.3, s + 5) - 0.5) * 1.5;
    const river = 7 * Math.sin(y / 11 + phase) + 3.2 * Math.sin(y / 4.3 + phase * 2) - 3;
    const width = 0.95 + 0.5 * Math.sin(y / 5 + phase);
    const lake = (layered(x / 9, y / 9, s + 9) - 0.31) * 16 + wobble * 0.6;
    return Math.min(Math.abs(x - river) * 0.8 - width + wobble, lake);
  }

  /** Under 0 er det skog, og over 1 er det tett by. */
  urban(x: number, y: number): number {
    return (layered(x / 8 + 40, y / 8, this.s + 77) - URBAN) * 14;
  }

  /** Husene med midten i feltet, fra nord mot syd. Gir fra seg tråden underveis. */
  *buildings(box: Box): Generator<void, Building[]> {
    const { s } = this;
    const found: Building[] = [];
    const reach = Math.ceil((DISTRICT * 0.8) / BLOCK);
    for (let i = Math.floor(box.left / DISTRICT) - 1; i <= Math.floor(box.right / DISTRICT) + 1; i++) {
      for (let j = Math.floor(box.top / DISTRICT) - 1; j <= Math.floor(box.bottom / DISTRICT) + 1; j++) {
        // Hver bydel har sin egen retning på gatene.
        const center = this.district(i, j);
        const angle = (hash(i, j, s + 6) - 0.5) * 1.3;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        for (let u = -reach; u <= reach; u++) {
          for (let v = -reach; v <= reach; v++) {
            const x = center.x + (u * cos - v * sin) * BLOCK;
            const y = center.y + (u * sin + v * cos) * BLOCK;
            if (x < box.left || x > box.right || y < box.top || y > box.bottom) continue;
            const urban = this.urban(x, y);
            const id = (i * 97 + u) * 1009 + j * 89 + v;
            if (urban < 0 || hash(id, 8, s) > 0.28 + urban / 2) continue;
            if (this.land(x, y) < -0.12 || !this.isInside(x, y, i, j)) continue;
            this.addBlock(found, { x, y }, angle, id, urban > 1.5 ? 1.5 : 1);
          }
        }
        yield;
      }
    }
    return found.sort((a, b) => a.y - b.y);
  }

  /** Trærne i feltet, fra nord mot syd. Større `spacing` gir færre og større trær. */
  *trees(box: Box, spacing: number, buildings: readonly Building[]): Generator<void, Tree[]> {
    const { s } = this;
    const found: Tree[] = [];
    const isBuilt = buildingFinder(buildings);
    const size = spacing / TREE_SPACING;
    for (let j = Math.floor(box.top / spacing); j * spacing < box.bottom; j++) {
      for (let i = Math.floor(box.left / spacing); i * spacing < box.right; i++) {
        const x = (i + hash(i, j, s + 20)) * spacing;
        const y = (j + hash(i, j, s + 21)) * spacing;
        const wild = layered(x / 2.2, y / 2.2, s + 60, 2);
        const urban = this.urban(x, y);
        const density = mix(1, 0.26, Math.max(0, Math.min(1, urban))) + (wild - 0.5) * 1.3;
        if (hash(i, j, s + 22) > density || isBuilt(x, y) || this.land(x, y) < 0.06) continue;
        // Noen få kjemper stikker opp over resten av skogen.
        const giant = urban < 0.8 && hash(i, j, s + 23) > 0.965 ? 0.2 : 0;
        const tone = Math.min(TREE_TONES - 1, Math.floor(hash(i, j, s + 25) * 3 + wild * 2.6));
        found.push({ x, y, radius: (0.12 + 0.09 * hash(i, j, s + 24)) * size + giant, tone, shape: hash(i, j, s + 26) });
      }
      yield;
    }
    return found.sort((a, b) => a.y - b.y);
  }

  /** Høybanene, delt der de har rast. */
  rails(): Point[][] {
    const phase = this.s % 97;
    const a = mix(-14, 14, hash(1, 7, this.s));
    const b = mix(-9, 9, hash(2, 7, this.s));
    const lines = [
      (t: number) => ({ x: t, y: a + 6 * Math.sin(t / 13 + phase) + t * 0.35 }),
      (t: number) => ({ x: b + 5 * Math.sin(t / 12 + phase * 3) - t * 0.3, y: t }),
    ];
    const pieces: Point[][] = [];
    lines.forEach((at, line) => {
      let piece: Point[] = [];
      for (let t = -RAIL_END; t < RAIL_END; t += RAIL_STEP) {
        if (noise(t / 2.6, line * 9, this.s + 90) > 0.24) piece.push(at(t));
        else if (piece.length) {
          pieces.push(piece);
          piece = [];
        }
      }
      pieces.push(piece);
    });
    return pieces.filter(({ length }) => length > 1);
  }

  private district(i: number, j: number): Point {
    return {
      x: (i + 0.15 + 0.7 * hash(i, j, this.s + 3)) * DISTRICT,
      y: (j + 0.15 + 0.7 * hash(i, j, this.s + 4)) * DISTRICT,
    };
  }

  /** Om stedet hører til denne bydelen, med en skogstripe mot de andre. */
  private isInside(x: number, y: number, i: number, j: number): boolean {
    const away = (column: number, row: number) => {
      const { x: a, y: b } = this.district(column, row);
      return Math.hypot(a - x, b - y);
    };
    const own = away(i, j) + 0.9;
    for (let a = i - 2; a <= i + 2; a++) {
      for (let b = j - 2; b <= j + 2; b++) if ((a !== i || b !== j) && away(a, b) < own) return false;
    }
    return true;
  }

  /** Et kvartal med ett eller flere hus. */
  private addBlock(found: Building[], at: Point, angle: number, id: number, tall: number): void {
    const pick = (k: number) => hash(id, k * 7 + 1, this.s);
    const add = (u: number, v: number, width: number, depth: number, height: number, kind: Building['kind'], k: number) =>
      found.push({
        x: at.x + u * Math.cos(angle) - v * Math.sin(angle),
        y: at.y + u * Math.sin(angle) + v * Math.cos(angle),
        width, depth, angle, height, kind,
        tone: Math.floor(pick(k) * ROOF_TONES),
        id: id * 13 + k,
      });
    const type = pick(2);
    if (type < 0.05) add(0, 0, 1.02, 1.02, 0.5, 'ring', 3);
    else if (type < 0.09) add(0, 0, 0.98, 0.98, 0.35, 'dome', 3);
    else if (type < 0.15) add(0, 0, 0.92, 0.92, 0.1, 'solar', 3);
    else if (type < 0.42) {
      for (const [u, v, k] of [[-0.24, -0.24, 4], [0.24, -0.24, 5], [-0.24, 0.24, 6], [0.24, 0.24, 7]]) {
        if (pick(k + 9) > 0.85) continue;
        add(u, v, 0.32 + 0.1 * pick(k), 0.32 + 0.1 * pick(k + 20), (0.12 + 0.5 * pick(k + 30) ** 2) * tall, 'box', k);
      }
    } else if (type < 0.7) {
      const isWide = pick(8) < 0.5;
      for (const side of [-0.24, 0.24]) {
        const height = (0.15 + 0.3 * pick(9 + side * 10)) * tall;
        if (isWide) add(side, 0, 0.36, 0.86, height, 'box', side < 0 ? 8 : 10);
        else add(0, side, 0.86, 0.36, height, 'box', side < 0 ? 8 : 10);
      }
    } else if (type < 0.86) {
      add(0, 0, 0.62 + 0.2 * pick(10), 0.62 + 0.2 * pick(11), (0.3 + 0.55 * pick(12)) * tall, 'box', 12);
    } else {
      add(-0.12, -0.12, 0.66, 0.66, 0.22, 'box', 13);
      add(0.3, 0.3, 0.26, 0.26, 0.8 * tall, 'box', 14);
    }
  }
}

/** Sier om et sted er dekket av et hus. Husene sorteres i ruter, så bare de nærmeste sjekkes. */
function buildingFinder(buildings: readonly Building[]): (x: number, y: number) => boolean {
  const cells = new Map<string, Building[]>();
  for (const building of buildings) {
    // Et hus er under halvannen mil bredt, så det når bare naborutene.
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const key = `${Math.floor(building.x) + i}:${Math.floor(building.y) + j}`;
        const cell = cells.get(key);
        if (cell) cell.push(building);
        else cells.set(key, [building]);
      }
    }
  }
  return (x, y) =>
    (cells.get(`${Math.floor(x)}:${Math.floor(y)}`) ?? []).some((b) => {
      const [dx, dy] = [x - b.x, y - b.y];
      const [cos, sin] = [Math.cos(b.angle), Math.sin(b.angle)];
      return Math.abs(dx * cos + dy * sin) < b.width / 2 && Math.abs(dy * cos - dx * sin) < b.depth / 2;
    });
}
