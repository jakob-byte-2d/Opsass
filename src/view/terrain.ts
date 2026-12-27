import type { Camera } from './camera';

/** Landskapet er bare til å se på, og påvirker ikke spillet. */

const SAMPLES = 160;
/** Bredden på en flis på skjermen er mellom dette og det dobbelte. */
const MIN_TILE = 200;
/** Så lenge får tegningen lage nye fliser per bilde, så spillet ikke hakker. */
const BUDGET_MS = 10;
const MAX_TILES = 160;

/** Bølgelengden til hvert lag i nautiske mil. Fine lag gir kyster og åser detaljer. */
const LAYERS = [22, 10, 4.6, 2.1, 1, 0.45, 0.2];
/** Høyden der hver farge slutter. Alt over den siste er fjell. */
const BANDS: [limit: number, color: [number, number, number]][] = [
  [0.35, [172, 198, 204]],
  [0.42, [192, 213, 214]],
  [0.433, [231, 226, 205]],
  [0.53, [214, 222, 194]],
  [0.62, [198, 211, 178]],
  [0.69, [213, 208, 180]],
  [Infinity, [201, 193, 172]],
];
const BASE = 'rgb(206, 216, 196)';

const tiles = new Map<string, HTMLCanvasElement>();
let tilesFor: number | null = null;

/** Tegner landskapet, og sier om noen fliser gjenstår til neste bilde. */
export function drawTerrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: Camera,
  seed: number,
): boolean {
  if (tilesFor !== seed) tiles.clear();
  tilesFor = seed;
  ctx.fillStyle = BASE;
  ctx.fillRect(0, 0, width, height);

  const level = Math.ceil(Math.log2(MIN_TILE / camera.scale));
  const miles = 2 ** level;
  const from = camera.toWorld({ x: 0, y: 0 });
  const to = camera.toWorld({ x: width, y: height });
  const deadline = performance.now() + BUDGET_MS;
  let missing = false;
  for (let row = Math.floor(from.y / miles); row * miles < to.y; row++) {
    for (let column = Math.floor(from.x / miles); column * miles < to.x; column++) {
      const key = `${level}:${column}:${row}`;
      let tile = tiles.get(key);
      if (!tile && performance.now() < deadline) tile = createTile(column, row, miles, seed);
      if (!tile) {
        missing = true;
        continue;
      }
      // Den som er brukt sist, ligger sist, så de eldste kastes først.
      tiles.delete(key);
      tiles.set(key, tile);
      const a = camera.toScreen({ x: column * miles, y: row * miles });
      const size = miles * camera.scale;
      // Litt overlapp skjuler skjøtene.
      ctx.drawImage(tile, a.x, a.y, size + 1, size + 1);
    }
  }
  for (const key of tiles.keys()) {
    if (tiles.size <= MAX_TILES) break;
    tiles.delete(key);
  }
  return missing;
}

function createTile(column: number, row: number, miles: number, seed: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SAMPLES;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(SAMPLES, SAMPLES);
  const step = miles / (SAMPLES - 1);
  // Det groveste laget er alltid med, så høyden er et tall også helt utzoomet.
  const layers = LAYERS.filter((wavelength, i) => i === 0 || wavelength > step * 2);
  const heights = new Float32Array(SAMPLES * SAMPLES);
  for (let y = 0; y < SAMPLES; y++) {
    for (let x = 0; x < SAMPLES; x++) {
      heights[y * SAMPLES + x] = heightAt(column * miles + x * step, row * miles + y * step, layers, seed);
    }
  }
  for (let y = 0; y < SAMPLES; y++) {
    for (let x = 0; x < SAMPLES; x++) {
      const i = y * SAMPLES + x;
      const height = heights[i];
      // Lyset kommer fra nordvest.
      const west = heights[y * SAMPLES + Math.max(0, x - 1)];
      const north = heights[Math.max(0, y - 1) * SAMPLES + x];
      const spread = Math.abs(height - west) + Math.abs(height - north);
      const [red, green, blue] = colorAt(height, spread);
      const slope = (2 * height - west - north) / step;
      // Sjøen får svake dønninger, så fart synes også over åpent vann.
      const isWater = height < BANDS[1][0];
      const limit = isWater ? 5 : 14;
      const light = Math.max(-limit, Math.min(limit, slope * (isWater ? 30 : 70)));
      image.data.set([red + light, green + light, blue + light, 255], i * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** Grensene mellom fargene blandes over omtrent ett punkt, så kystene ikke blir hakkete. */
function colorAt(height: number, spread: number): [number, number, number] {
  const i = BANDS.findIndex(([limit]) => height < limit + spread);
  const [limit, color] = BANDS[i];
  if (height <= limit - spread || i === BANDS.length - 1) return color;
  const next = BANDS[i + 1][1];
  const t = (height - limit + spread) / (2 * spread);
  return [mix(color[0], next[0], t), mix(color[1], next[1], t), mix(color[2], next[2], t)];
}

/** Fra 0 til 1. */
function heightAt(x: number, y: number, wavelengths: readonly number[], seed: number): number {
  let sum = 0;
  let total = 0;
  let weight = 1;
  wavelengths.forEach((wavelength, layer) => {
    sum += weight * noise(x / wavelength, y / wavelength, seed + layer * 1013);
    total += weight;
    weight *= 0.5;
  });
  return sum / total;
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

function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 144269);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
