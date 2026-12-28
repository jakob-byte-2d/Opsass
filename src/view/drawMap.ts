import { CONFIG } from '../sim/config';
import { pointAlong, type Point } from '../sim/geometry';
import { cellCorner, columnName, rowName, type Cell } from '../sim/grid';
import type { Salvo } from '../sim/guns';
import type { Mark } from '../sim/marks';
import { knownThreats } from '../sim/threats';
import { predictTrack, type Vessel } from '../sim/vessel';
import { sights, type Sight, type World } from '../sim/world';
import { drawAirship, drawShipShadow } from './airship';
import type { Exhaust } from './exhaust';
import type { Camera } from './camera';
import { drawDepot } from './drawDepot';
import { drawMission, drawSearchArea } from './drawMission';
import { drawCoverageOfStations, drawStations } from './drawStation';
import { drawTools } from './drawTools';
import { drawVeil } from './drawVeil';
import { drawFacilities } from './facility';
import { FONT, PALETTE } from './palette';
import { drawTerrain } from './terrain';
import type { Tab, Tool } from './tools';

/** Stripa beregnes så langt fram, og fortsetter så rett fram ut av skjermen. */
const PREDICT_SECONDS = 1800;
const PREDICT_INTERVAL = 10;
const FAR = 1000;

/** Under så mange piksler per nautisk mil ligger tegnene tettere enn skipet er langt. */
const FAR_SCALE = 4;

export interface MapView {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  camera: Camera;
  /** Markeringen spilleren holder på med. */
  selectedMark: number | null;
  tab: Tab;
  /** Verktøyene i den åpne fanen som skipet har. */
  tools: readonly Tool[];
  /** Verktøyet spilleren stiller inn akkurat nå. */
  adjusted: Tool | null;
  /** Ruta til en melding spilleren har trykket på. */
  pointed: Cell | null;
  exhaust?: Exhaust;
}

/**
 * Kartet er verden sett ovenfra med rutenett: landskapet med anleggene, dempet der ingen ser, søkeområdet, basen, depotene, stasjonene, det spilleren kan se, kursstripa, egne
 * markeringer, og siktene og bildene til verktøyene i den åpne fanen.
 * Returnerer true når landskapet trenger ett bilde til.
 */
export function drawMap(view: MapView, world: World): boolean {
  const { ctx, width, height, camera } = view;
  const isUnfinished = drawTerrain(ctx, width, height, camera, world.seed);
  drawFacilities(view, world);
  drawShipShadow(ctx, camera.toScreen(world.vessel.position), world.vessel.heading);
  for (const { kind, position, heading } of sights(world)) {
    if (kind === 'vessel') drawShipShadow(ctx, camera.toScreen(position), heading);
  }
  drawVeil(view, world);
  drawGrid(view);
  drawSearchArea(view, world);
  drawCoverageOfStations(view, world);
  drawTools(view, world);
  drawCourse(view, world.vessel);
  // Skipet er like stort langt ute, så der ligger det under tegnene i stedet for å dekke dem.
  const isFar = camera.scale < FAR_SCALE;
  if (isFar) drawOwnShip(view, world);
  drawStations(view, world);
  for (const depot of world.depots) drawDepot(view, depot);
  drawMission(view, world);
  for (const sight of sights(world)) drawSight(view, sight);
  if (view.pointed) drawPointed(view, view.pointed);
  for (const mark of world.marks) drawMark(view, mark);
  for (const { position } of world.decoys.burning) drawFlare(view, position);
  for (const { position } of world.hangar.out) drawDrone(view, position);
  for (const salvo of world.salvos) drawSalvo(view, salvo);
  for (const { position, course } of world.missiles) drawDart(view, position, course);
  for (const { position } of knownThreats(world)) if (position) drawFlare(view, position);
  if (!isFar) drawOwnShip(view, world);
  for (const { course } of knownThreats(world)) drawWarning(view, world.vessel.position, course);
  drawCellNames(view);
  return isUnfinished;
}

function drawOwnShip({ ctx, camera, exhaust }: MapView, world: World): void {
  const { vessel, upgrades, hull, maxHull } = world;
  exhaust?.draw(ctx, camera);
  drawAirship(ctx, camera.toScreen(vessel.position), vessel.heading, true, {
    upgrades,
    phase: exhaust?.rotation,
    throttle: Math.max(vessel.speed, vessel.orderedSpeed) / CONFIG.fullSpeed,
    damage: 1 - hull / maxHull,
  });
}

/** Linjene mellom kolonnene og radene. */
function drawGrid({ ctx, width, height, camera }: MapView): void {
  const { cells } = CONFIG.grid;
  const first = camera.toScreen(cellCorner({ column: 0, row: 0 }));
  const last = camera.toScreen(cellCorner({ column: cells, row: cells }));
  const [left, right] = [Math.max(0, first.x), Math.min(width, last.x)];
  const [top, bottom] = [Math.max(0, first.y), Math.min(height, last.y)];
  ctx.strokeStyle = PALETTE.gridLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= cells; i++) {
    const { x, y } = camera.toScreen(cellCorner({ column: i, row: i }));
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
  }
  ctx.stroke();
}

/** Navnene står langs kanten av skjermen, så de alltid synes. */
function drawCellNames({ ctx, width, height, camera }: MapView): void {
  const { cellSize, cells } = CONFIG.grid;
  const size = cellSize * camera.scale;
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const write = (name: string, x: number, y: number) => {
    ctx.strokeText(name, x, y);
    ctx.fillText(name, x, y);
  };
  // Langt ute er det ikke plass til alle navnene.
  const every = Math.ceil(24 / size);
  for (let i = 0; i < cells; i += every) {
    const corner = camera.toScreen(cellCorner({ column: i, row: i }));
    const x = inView(corner.x, size, 26, width);
    const y = inView(corner.y, size, 26, height);
    if (x !== null) write(columnName(i), x, 13);
    if (y !== null) write(rowName(i), 13, y);
  }
}

/** Midten av den delen av ruta som synes, eller null når det ikke er plass til navnet. */
function inView(corner: number, size: number, from: number, to: number): number | null {
  const start = Math.max(corner, from);
  const end = Math.min(corner + size, to);
  return end - start < Math.min(12, size) ? null : (start + end) / 2;
}

/** En rød pil inn mot skipet fra den kanten missilet kommer. Den vises i alle faner. */
function drawWarning({ ctx, camera }: MapView, position: Point, course: number): void {
  const p = camera.toScreen(position);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate((course * Math.PI) / 180);
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(13, -46);
  ctx.lineTo(5, -46);
  ctx.lineTo(5, -72);
  ctx.lineTo(-5, -72);
  ctx.lineTo(-5, -46);
  ctx.lineTo(-13, -46);
  ctx.closePath();
  ctx.fillStyle = PALETTE.danger;
  ctx.strokeStyle = PALETTE.paper;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

/** Ruta meldingen gjelder. Den vises bare en kort stund, og ligner ikke en markering. */
function drawPointed({ ctx, camera }: MapView, cell: Cell): void {
  const corner = camera.toScreen(cellCorner(cell));
  const size = CONFIG.grid.cellSize * camera.scale;
  ctx.fillStyle = PALETTE.beam;
  ctx.strokeStyle = PALETTE.ink;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(corner.x, corner.y, size, size);
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(corner.x, corner.y, size, size);
}

/** Markeringene har en farge ingenting i verden har. */
function drawMark({ ctx, camera, selectedMark }: MapView, { id, position, kind }: Mark): void {
  const p = camera.toScreen(position);
  ctx.beginPath();
  if (kind === 'depot') ctx.rect(p.x - 9, p.y - 9, 18, 18);
  else if (kind === 'vessel') {
    ctx.moveTo(p.x, p.y - 12);
    ctx.lineTo(p.x + 11, p.y + 8);
    ctx.lineTo(p.x - 11, p.y + 8);
    ctx.closePath();
  } else ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PALETTE.paper;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = ctx.fillStyle = PALETTE.mark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
  ctx.fill();
  if (id !== selectedMark) return;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Stripa følger svingen skipet kommer til å gjøre. Uten fart er den stiplet. */
function drawCourse({ ctx, camera }: MapView, vessel: Vessel): void {
  const idle = vessel.orderedSpeed === 0;
  const track = idle
    ? [vessel.position]
    : predictTrack(vessel, PREDICT_SECONDS, PREDICT_INTERVAL);
  // Svak nok til å ligge under det sensorene viser.
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = PALETTE.course;
  ctx.lineWidth = idle ? 1.5 : 2;
  ctx.lineJoin = 'round';
  ctx.setLineDash(idle ? [10, 8] : []);
  ctx.beginPath();
  for (const point of [...track, pointAlong(track[track.length - 1], vessel.orderedCourse, FAR)]) {
    const p = camera.toScreen(point);
    ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

function drawSight(view: MapView, { kind, position, heading }: Sight): void {
  if (kind === 'vessel') drawAirship(view.ctx, view.camera.toScreen(position), heading, false);
  else drawWreck(view, position);
}

function drawWreck({ ctx, camera }: MapView, position: Point): void {
  const p = camera.toScreen(position);
  ctx.beginPath();
  ctx.moveTo(p.x - 7, p.y - 7);
  ctx.lineTo(p.x + 7, p.y + 7);
  ctx.moveTo(p.x + 7, p.y - 7);
  ctx.lineTo(p.x - 7, p.y + 7);
  ctx.lineCap = 'round';
  for (const [color, width] of [[PALETTE.paper, 7], [PALETTE.danger, 3.5]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

function drawDrone({ ctx, camera }: MapView, position: Point): void {
  const p = camera.toScreen(position);
  ctx.fillStyle = PALETTE.drone;
  ctx.strokeStyle = PALETTE.paper;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 7);
  ctx.lineTo(p.x + 7, p.y);
  ctx.lineTo(p.x, p.y + 7);
  ctx.lineTo(p.x - 7, p.y);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
}

function drawDart({ ctx, camera }: MapView, position: Point, course: number): void {
  const p = camera.toScreen(position);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate((course * Math.PI) / 180);
  ctx.fillStyle = PALETTE.danger;
  ctx.strokeStyle = PALETTE.paper;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(4, 7);
  ctx.lineTo(-4, 7);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

/** Granatene som korte streker, så de synes selv om de er raske. */
function drawSalvo({ ctx, camera }: MapView, { own, origin, courses, travelled }: Salvo): void {
  ctx.lineCap = 'round';
  for (const course of courses) {
    const from = camera.toScreen(pointAlong(origin, course, Math.max(0, travelled - 0.6)));
    const to = camera.toScreen(pointAlong(origin, course, travelled));
    for (const [color, width] of [[PALETTE.ink, 5], [own ? PALETTE.beam : PALETTE.dangerOnDark, 2.5]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }
  }
  ctx.lineCap = 'butt';
}

/** Et lys mot landskapet: et narremål som brenner, eller et missil på vei. */
function drawFlare({ ctx, camera }: MapView, position: Point): void {
  const p = camera.toScreen(position);
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 14);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(0.35, PALETTE.heat);
  glow.addColorStop(1, 'rgba(217, 72, 15, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
  ctx.fill();
}
