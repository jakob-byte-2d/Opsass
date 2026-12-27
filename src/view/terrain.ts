import type { Camera } from './camera';
import { City, hash, layered, mix, TREE_SPACING } from './city';
import { drawBuilding, drawBuildingShadows, drawRails, drawTree, grey } from './photo';

/** Landskapet er et svart-hvitt flyfoto av byen. Det er bare til å se på, og påvirker ikke spillet. */

/** Piksler på hver side av en flis, og punkter på bakken under husene og trærne. */
const SIZE = 512;
const GROUND = 192;
/** Bredden på en flis på skjermen er mellom dette og det dobbelte. */
const MIN_TILE = 200;
/** Så lenge får tegningen lage fliser per bilde, så spillet ikke hakker. */
const BUDGET_MS = 10;
/** Hver flis tar 1 MB. */
const MAX_TILES = 48;
/** Fliser så langt utenfor skjermen, i piksler, lages på forhånd. */
const AHEAD = 60;
/** Trærne står aldri tettere enn dette, i piksler på flisen. Langt ute er de derfor større. */
const MIN_TREE_GAP = 5;
/** Husene og skyggene deres kan stikke så langt inn i naboflisen, i nautiske mil. */
const OVERLAP = 1.4;
/** En form med mange tusen skygger tar et halvt sekund å fylle, så de deles opp. */
const SHADOWS_AT_ONCE = 40;
const BASE = 'rgb(62, 60, 56)';

interface Tile {
  level: number;
  column: number;
  row: number;
}

const tiles = new Map<string, Tile & { canvas: HTMLCanvasElement }>();
/** Flisen som tegnes nå. Den kan ta flere bilder. */
let job: { key: string; tile: Tile; work: Generator<void, HTMLCanvasElement> } | null = null;
let city = new City(0);
let cityFor: number | null = null;

/** Tegner landskapet, og sier om noen fliser gjenstår til neste bilde. */
export function drawTerrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: Camera,
  seed: number,
): boolean {
  if (cityFor !== seed) {
    tiles.clear();
    job = null;
    city = new City(seed);
    cityFor = seed;
  }
  ctx.fillStyle = BASE;
  ctx.fillRect(0, 0, width, height);

  const wanted = wantedTiles(width, height, camera);
  const isUnfinished = makeTiles(wanted);
  // Der en flis mangler, vises en grovere eller finere en så lenge.
  if (isUnfinished) {
    const spare = [...tiles.values()].filter(({ level }) => level !== wanted[0].level);
    for (const tile of spare.sort((a, b) => b.level - a.level)) drawTile(ctx, camera, tile);
  }
  for (const tile of wanted) {
    const key = keyOf(tile);
    const made = tiles.get(key);
    if (!made) continue;
    // Den som er brukt sist, ligger sist, så de eldste kastes først.
    tiles.delete(key);
    tiles.set(key, made);
    drawTile(ctx, camera, made);
  }
  for (const key of tiles.keys()) {
    if (tiles.size <= Math.max(MAX_TILES, wanted.length)) break;
    tiles.delete(key);
  }
  return isUnfinished;
}

/** Flisene som dekker skjermen, de nærmest midten først. */
function wantedTiles(width: number, height: number, camera: Camera): Tile[] {
  const level = Math.ceil(Math.log2(MIN_TILE / camera.scale));
  const miles = 2 ** level;
  const from = camera.toWorld({ x: -AHEAD, y: -AHEAD });
  const to = camera.toWorld({ x: width + AHEAD, y: height + AHEAD });
  const found: Tile[] = [];
  for (let row = Math.floor(from.y / miles); row * miles < to.y; row++) {
    for (let column = Math.floor(from.x / miles); column * miles < to.x; column++) found.push({ level, column, row });
  }
  const away = ({ column, row }: Tile) =>
    Math.hypot((column + 0.5) * miles - camera.center.x, (row + 0.5) * miles - camera.center.y);
  return found.sort((a, b) => away(a) - away(b));
}

/** Lager fliser til tiden er ute, og sier om det gjenstår noen. */
function makeTiles(wanted: readonly Tile[]): boolean {
  const deadline = performance.now() + BUDGET_MS;
  if (job && !wanted.some((tile) => keyOf(tile) === job!.key)) job = null;
  for (;;) {
    if (!job) {
      const tile = wanted.find((each) => !tiles.has(keyOf(each)));
      if (!tile) return false;
      job = { key: keyOf(tile), tile, work: paint(tile) };
    }
    while (performance.now() < deadline) {
      const { done, value } = job.work.next();
      if (!done) continue;
      tiles.set(job.key, { ...job.tile, canvas: value });
      job = null;
      break;
    }
    if (job) return true;
  }
}

function keyOf({ level, column, row }: Tile): string {
  return `${level}:${column}:${row}`;
}

function drawTile(ctx: CanvasRenderingContext2D, camera: Camera, { level, column, row, canvas }: Tile & { canvas: HTMLCanvasElement }): void {
  const miles = 2 ** level;
  const { x, y } = camera.toScreen({ x: column * miles, y: row * miles });
  // Litt overlapp skjuler skjøtene.
  const size = miles * camera.scale + 1;
  ctx.drawImage(canvas, x, y, size, size);
}

/** Tegner én flis, og gir fra seg tråden mellom hver lille bit. */
function* paint({ level, column, row }: Tile): Generator<void, HTMLCanvasElement> {
  const miles = 2 ** level;
  const scale = SIZE / miles;
  const [left, top] = [column * miles, row * miles];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;

  const ground = yield* paintGround(left, top, miles);
  ctx.drawImage(ground, 0, 0, SIZE, SIZE);

  const spacing = Math.max(TREE_SPACING, MIN_TREE_GAP / scale);
  const margin = OVERLAP + spacing;
  const box = { left: left - margin, top: top - margin, right: left + miles + margin, bottom: top + miles + margin };
  const buildings = yield* city.buildings(box);
  const trees = yield* city.trees(box, spacing, buildings);

  // Tegnes i nautiske mil fra hjørnet av flisen.
  ctx.scale(scale, scale);
  ctx.translate(-left, -top);
  for (let i = 0; i < buildings.length; i += SHADOWS_AT_ONCE) {
    drawBuildingShadows(ctx, buildings.slice(i, i + SHADOWS_AT_ONCE));
    yield;
  }
  // Fra nord mot syd, så det som står foran, dekker det som står bak.
  let next = 0;
  let count = 0;
  for (const building of buildings) {
    for (; next < trees.length && trees[next].y < building.y + building.depth / 2; next++) {
      drawTree(ctx, trees[next], scale);
      if (++count % 100 === 0) yield;
    }
    drawBuilding(ctx, building, scale);
    if (++count % 10 === 0) yield;
  }
  for (; next < trees.length; next++) {
    drawTree(ctx, trees[next], scale);
    if (++count % 100 === 0) yield;
  }
  drawRails(ctx, city.rails(), box, scale);
  // Svakt filmkorn og lokal kontrast også over trær og ruiner, lagret i flisen.
  ctx.resetTransform();
  const photo = ctx.getImageData(0, 0, SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      const grain = (hash(x + column * SIZE, y + row * SIZE, level + 113) - .5) * 8;
      for (let c = 0; c < 3; c++) photo.data[i+c] = Math.max(0, Math.min(255, (photo.data[i+c] - 80) * 1.07 + 78 + grain));
    }
    if (y % 16 === 0) yield;
  }
  ctx.putImageData(photo, 0, 0);
  return canvas;
}

/** Bakken: skogbunn, gater og vann, med korn som i en gammel film. */
function* paintGround(left: number, top: number, miles: number): Generator<void, HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = GROUND;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(GROUND, GROUND);
  for (let row = 0; row < GROUND; row++) {
    for (let column = 0; column < GROUND; column++) {
      const x = left + ((column + 0.5) / GROUND) * miles;
      const y = top + ((row + 0.5) / GROUND) * miles;
      const grain = (hash(column + left * 97, row + top * 89, 5) - 0.5) * 14;
      image.data.set([...grey(brightnessAt(x, y) + grain), 255], (row * GROUND + column) * 4);
    }
    if (row % 4 === 0) yield;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function brightnessAt(x: number, y: number): number {
  const land = city.land(x, y);
  // Vannet er mørkest på dypet, med en lys strandkant.
  if (land < 0) return land > -0.06 ? 104 : mix(78, 42, Math.min(1, -land / 1.1));
  const rough = layered(x * 2.4, y * 2.4, 8, 2);
  const street = Math.max(0, Math.min(1, city.urban(x, y) + 0.3));
  const inland = mix(mix(38, 62, rough), mix(80, 104, rough), street);
  return mix(112, inland, Math.min(1, land * 10));
}
