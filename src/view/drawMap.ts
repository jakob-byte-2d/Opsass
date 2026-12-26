import { CONFIG } from '../sim/config';
import { pointAlong, type Point } from '../sim/geometry';
import { intercept } from '../sim/codes';
import { rangeAt } from '../sim/fuel';
import { cellCorner, columnName, rowName, type Cell } from '../sim/grid';
import { heatSources } from '../sim/infrared';
import { radioClues } from '../sim/radio';
import { knownThreats } from '../sim/threats';
import { predictTrack, type Vessel } from '../sim/vessel';
import { contacts, type World } from '../sim/world';
import type { Camera } from './camera';
import { contactName, formatAge, formatFrequency, formatMiles } from './format';
import { PALETTE } from './palette';

const FONT = 'B612, system-ui, sans-serif';
/** Stripa beregnes så langt fram, og fortsetter så rett fram ut av skjermen. */
const PREDICT_SECONDS = 3600;
const PREDICT_INTERVAL = 10;
const TICK_SECONDS = 600;
const FAR = 400;
const CONTACT_COLOR = { unknown: PALETTE.radar, depot: PALETTE.ink, vessel: PALETTE.danger, wreck: PALETTE.mutedInk };

export interface MapView {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  camera: Camera;
  showBearings: boolean;
  /** Synsfeltet til infrarødt tegnes bare mens spilleren bruker det. */
  showInfrared: boolean;
  /** Siktet tegnes mens spilleren har Missiler oppe. */
  showAim: boolean;
  showDroneAim: boolean;
}

export function drawMap(view: MapView, world: World, wake: readonly Point[]): void {
  const { vessel } = world;
  drawGrid(view);
  drawClues(view, world);
  drawIntercept(view, world);
  drawCellNames(view);
  if (view.showInfrared) drawInfraredField(view, world);
  drawRange(view, world);
  if (world.radar.on) {
    drawReach(view, vessel, CONFIG.radar, PALETTE.radar);
  }
  if (world.jammer.on) {
    drawReach(view, vessel, CONFIG.jammer, PALETTE.jammer);
  }
  drawWake(view, vessel, wake);
  if (vessel.orderedSpeed > 0) drawCourse(view, vessel);
  else drawIdleCourse(view, vessel);
  if (view.showBearings) drawBearings(view, world);
  drawHeat(view, world);
  if (view.showAim) drawAim(view, world);
  drawContacts(view, world);
  if (view.showDroneAim) drawDroneAim(view, world);
  drawDrones(view, world);
  drawMissiles(view, world);
  drawDecoys(view, world);
  drawThreats(view, world);
  drawVessel(view, vessel);
  drawScale(view);
}

/** Rutene er alltid lette å telle: 1, 5 eller 25 nautiske mil etter zoom. */
function gridStep(scale: number): number {
  return [1, 5, 25].find((step) => step * scale >= 28) ?? 25;
}

function drawGrid({ ctx, width, height, camera }: MapView): void {
  ctx.fillStyle = PALETTE.chart;
  ctx.fillRect(0, 0, width, height);
  const step = gridStep(camera.scale);
  const from = camera.toWorld({ x: 0, y: 0 });
  const to = camera.toWorld({ x: width, y: height });
  ctx.lineWidth = 1;
  for (let i = Math.ceil(from.x / step); i * step <= to.x; i++) {
    const x = Math.round(camera.toScreen({ x: i * step, y: 0 }).x) + 0.5;
    line(ctx, { x, y: 0 }, { x, y: height }, i % 5 === 0);
  }
  for (let i = Math.ceil(from.y / step); i * step <= to.y; i++) {
    const y = Math.round(camera.toScreen({ x: 0, y: i * step }).y) + 0.5;
    line(ctx, { x: 0, y }, { x: width, y }, i % 5 === 0);
  }
}

/** Navnene står langs kanten av skjermen, så de alltid synes. */
function drawCellNames({ ctx, width, height, camera }: MapView): void {
  const { cellSize, cells } = CONFIG.grid;
  const size = cellSize * camera.scale;
  ctx.fillStyle = PALETTE.mutedInk;
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Langt ute er det ikke plass til alle navnene.
  const every = Math.ceil(24 / size);
  for (let i = 0; i < cells; i += every) {
    const corner = camera.toScreen(cellCorner({ column: i, row: i }));
    const x = corner.x + size / 2;
    const y = corner.y + size / 2;
    if (x > 24 && x < width - 8) ctx.fillText(columnName(i), x, 12);
    if (y > 24 && y < height - 44) ctx.fillText(rowName(i), 13, y);
  }
}

/** En kolonne eller rad alene gir et bånd. Begge gir ruta der depotet ligger. */
function drawClues({ ctx, width, height, camera }: MapView, world: World): void {
  const size = CONFIG.grid.cellSize * camera.scale;
  for (const { frequency, column, row } of radioClues(world)) {
    const corner = camera.toScreen(cellCorner({ column: column ?? 0, row: row ?? 0 }));
    const x = column === null ? 0 : corner.x;
    const y = row === null ? 0 : corner.y;
    const w = column === null ? width : size;
    const h = row === null ? height : size;
    ctx.fillStyle = PALETTE.radio;
    ctx.globalAlpha = 0.14;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 1;
    if (column === null || row === null) continue;
    ctx.strokeStyle = PALETTE.radio;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(formatFrequency(frequency), x, y - 3);
  }
}

/** Så langt drivstoffet rekker med farten som er valgt. Uten fart vises halv fart. */
function drawRange({ ctx, camera }: MapView, world: World): void {
  const p = camera.toScreen(world.vessel.position);
  const miles = rangeAt(world, world.vessel.orderedSpeed || CONFIG.speeds[1].knots);
  if (miles < 1) return;
  const radius = miles * camera.scale;
  ctx.strokeStyle = ctx.fillStyle = PALETTE.ink;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([10, 4]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`Rekkevidde ${formatMiles(miles)}`, p.x, p.y + radius - 4);
}

/** Den siste meldingen spilleren kan lese: hvor skipet var, og hvor det skulle. */
function drawIntercept({ ctx, camera }: MapView, world: World): void {
  const message = intercept(world);
  if (!message?.position) return;
  const size = CONFIG.grid.cellSize * camera.scale;
  const corner = (cell: Cell) => camera.toScreen(cellCorner(cell));
  const from = corner(message.position);
  ctx.strokeStyle = ctx.fillStyle = PALETTE.danger;
  ctx.globalAlpha = 0.1;
  ctx.fillRect(from.x, from.y, size, size);
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2;
  ctx.strokeRect(from.x, from.y, size, size);
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`Skip, ${formatAge(world.time - message.time)}`, from.x, from.y - 3);
  if (!message.target) return;
  const to = corner(message.target);
  ctx.setLineDash([5, 5]);
  ctx.strokeRect(to.x, to.y, size, size);
  ctx.beginPath();
  ctx.moveTo(from.x + size / 2, from.y + size / 2);
  ctx.lineTo(to.x + size / 2, to.y + size / 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Ytre bue er for skip, indre bue for depoter, som er kaldere. */
function drawInfraredField({ ctx, camera }: MapView, world: World): void {
  const { fieldOfView, depotRange, vesselRange } = CONFIG.infrared;
  const p = camera.toScreen(world.vessel.position);
  const from = ((world.infrared.course - fieldOfView / 2 - 90) * Math.PI) / 180;
  const to = from + (fieldOfView * Math.PI) / 180;
  ctx.fillStyle = PALETTE.heat;
  ctx.globalAlpha = 0.12;
  for (const range of [vesselRange, depotRange]) {
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.arc(p.x, p.y, range * camera.scale, from, to);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Stiplet der missilet bare flyr, og et felt der det kan finne et mål. */
function drawAim({ ctx, camera }: MapView, world: World): void {
  const { course, seekFrom } = world.launcher;
  const { seekLength, seekerRange, seekerField } = CONFIG.missiles;
  const ship = world.vessel.position;
  const from = camera.toScreen(ship);
  const start = camera.toScreen(pointAlong(ship, course, seekFrom));
  ctx.strokeStyle = ctx.fillStyle = PALETTE.danger;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(start.x, start.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Feltet er kjeglen til søkeren, dratt fra der søket begynner til der det slutter.
  const radius = seekerRange * camera.scale;
  const angle = ((course - 90) * Math.PI) / 180;
  const half = (seekerField * Math.PI) / 360;
  const end = camera.toScreen(pointAlong(ship, course, seekFrom + seekLength));
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(start.x + Math.cos(angle - half) * radius, start.y + Math.sin(angle - half) * radius);
  ctx.arc(end.x, end.y, radius, angle - half, angle + half);
  ctx.lineTo(start.x + Math.cos(angle + half) * radius, start.y + Math.sin(angle + half) * radius);
  ctx.closePath();
  ctx.globalAlpha = 0.16;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** Ringen viser hva dronen ser når den er framme. */
function drawDroneAim({ ctx, camera }: MapView, world: World): void {
  const ship = world.vessel.position;
  const from = camera.toScreen(ship);
  const to = camera.toScreen(pointAlong(ship, world.hangar.course, world.hangar.distance));
  ctx.strokeStyle = ctx.fillStyle = PALETTE.drone;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(to.x, to.y, CONFIG.drones.sightRange * camera.scale, 0, Math.PI * 2);
  ctx.globalAlpha = 0.12;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
}

function drawDrones({ ctx, camera }: MapView, world: World): void {
  ctx.fillStyle = PALETTE.drone;
  for (const { position } of world.hangar.out) {
    const p = camera.toScreen(position);
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CONFIG.drones.sightRange * camera.scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 8);
    ctx.lineTo(p.x + 8, p.y);
    ctx.lineTo(p.x, p.y + 8);
    ctx.lineTo(p.x - 8, p.y);
    ctx.fill();
  }
}

/** Ringen er området skipet må ut av før missilet treffer narremålet. */
function drawDecoys({ ctx, camera }: MapView, world: World): void {
  ctx.strokeStyle = ctx.fillStyle = PALETTE.heat;
  for (const { position } of world.decoys.burning) {
    const p = camera.toScreen(position);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(9, CONFIG.threats.blastRange * camera.scale), 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Et missil på vei vises der det er, eller som en tykk linje når bare retningen er kjent. */
function drawThreats({ ctx, camera }: MapView, world: World): void {
  const ship = world.vessel.position;
  const from = camera.toScreen(ship);
  ctx.strokeStyle = ctx.fillStyle = PALETTE.danger;
  for (const { course, position } of knownThreats(world)) {
    const to = camera.toScreen(position ?? pointAlong(ship, course, CONFIG.radar.exposureRange));
    ctx.lineWidth = position ? 2 : 6;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    if (!position) continue;
    ctx.beginPath();
    ctx.arc(to.x, to.y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMissiles({ ctx, camera }: MapView, world: World): void {
  const { seekerRange, seekerField } = CONFIG.missiles;
  for (const missile of world.missiles) {
    const p = camera.toScreen(missile.position);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate((missile.course * Math.PI) / 180);
    ctx.fillStyle = PALETTE.danger;
    if (missile.phase !== 'cruising') {
      const half = (seekerField * Math.PI) / 360;
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, seekerRange * camera.scale, -Math.PI / 2 - half, -Math.PI / 2 + half);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = PALETTE.chart;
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
}

/** Bare retningen er kjent, så strekene rekker til yttergrensen for det sensoren ser. */
function drawHeat({ ctx, camera }: MapView, world: World): void {
  const { position } = world.vessel;
  const from = camera.toScreen(position);
  ctx.strokeStyle = PALETTE.heat;
  for (const { course, strength } of heatSources(world)) {
    const to = camera.toScreen(pointAlong(position, course, CONFIG.infrared.vesselRange));
    ctx.lineWidth = 2 + strength * 5;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }
}

function line(ctx: CanvasRenderingContext2D, a: Point, b: Point, strong: boolean): void {
  ctx.strokeStyle = strong ? PALETTE.gridStrong : PALETTE.grid;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function drawPath({ ctx, camera }: MapView, points: readonly Point[]): void {
  ctx.beginPath();
  for (const point of points) {
    const p = camera.toScreen(point);
    ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}

function drawWake(view: MapView, vessel: Vessel, wake: readonly Point[]): void {
  const { ctx } = view;
  ctx.strokeStyle = PALETTE.mutedInk;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([2, 5]);
  drawPath(view, [...wake, vessel.position]);
  ctx.setLineDash([]);
}

/** Stripa følger svingen skipet kommer til å gjøre. Strekene viser hvert tiende minutt. */
function drawCourse(view: MapView, vessel: Vessel): void {
  const { ctx, camera } = view;
  const track = predictTrack(vessel, PREDICT_SECONDS, PREDICT_INTERVAL);
  const end = track[track.length - 1];
  ctx.strokeStyle = PALETTE.course;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  drawPath(view, [...track, pointAlong(end, vessel.orderedCourse, FAR)]);

  const stride = TICK_SECONDS / PREDICT_INTERVAL;
  ctx.fillStyle = PALETTE.course;
  ctx.font = `700 12px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  const vesselAt = camera.toScreen(vessel.position);
  for (let i = stride; i < track.length; i += stride) {
    const p = camera.toScreen(track[i]);
    const before = camera.toScreen(track[i - 1]);
    const length = Math.hypot(p.x - before.x, p.y - before.y);
    if (length * stride < 24 || Math.hypot(p.x - vesselAt.x, p.y - vesselAt.y) < 24) continue;
    const side = { x: -(p.y - before.y) / length, y: (p.x - before.x) / length };
    ctx.beginPath();
    ctx.moveTo(p.x - side.x * 8, p.y - side.y * 8);
    ctx.lineTo(p.x + side.x * 8, p.y + side.y * 8);
    ctx.stroke();
    // Teksten vokser bort fra stripa, så den aldri ligger oppå den.
    ctx.textAlign = side.x > 0.3 ? 'left' : side.x < -0.3 ? 'right' : 'center';
    // Når merkene står tett, får bare hver halvtime tekst.
    if (length * stride < 52 && (i / stride) % 3 !== 0) continue;
    const label = `${(i * PREDICT_INTERVAL) / 60} min`;
    ctx.fillText(label, p.x + side.x * 14, p.y + side.y * 18);
  }
}

/** Uten fart går skipet ingen steder, men den valgte retningen vises likevel. */
function drawIdleCourse(view: MapView, vessel: Vessel): void {
  const { ctx } = view;
  ctx.strokeStyle = PALETTE.course;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  drawPath(view, [vessel.position, pointAlong(vessel.position, vessel.orderedCourse, FAR)]);
  ctx.setLineDash([]);
}

/** Indre ring er det radaren ser. Ytre ring er hvor langt unna den kan høres. */
function drawReach(
  { ctx, camera }: MapView,
  vessel: Vessel,
  { range, exposureRange }: { range: number; exposureRange: number },
  color: string,
): void {
  const p = camera.toScreen(vessel.position);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, range * camera.scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 7]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, exposureRange * camera.scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Linja er like lang som hørevidden: radaren må ha vært et sted langs den. */
function drawBearings({ ctx, camera }: MapView, world: World): void {
  ctx.strokeStyle = ctx.fillStyle = PALETTE.bearing;
  world.bearings.forEach((bearing, i) => {
    const newest = i === world.bearings.length - 1;
    const age = (world.time - bearing.time) / CONFIG.listening.keepSeconds;
    const from = camera.toScreen(bearing.origin);
    const to = camera.toScreen(
      pointAlong(bearing.origin, bearing.course, CONFIG.radar.exposureRange),
    );
    ctx.globalAlpha = 0.85 - 0.6 * age;
    ctx.lineWidth = newest ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(from.x, from.y, 3, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

/** En kontakt er en åpen ring til skipet er nær nok til å se om det er et depot eller et skip. */
function drawContacts({ ctx, camera }: MapView, world: World): void {
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const contact of contacts(world)) {
    const p = camera.toScreen(contact.position);
    ctx.fillStyle = ctx.strokeStyle = CONTACT_COLOR[contact.kind];
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (contact.kind === 'depot') {
      ctx.rect(p.x - 8, p.y - 8, 16, 16);
      // Åpen firkant til skipet selv har vært der.
      if (contact.visited) ctx.fill();
      else ctx.stroke();
    } else if (contact.kind === 'vessel') {
      ctx.moveTo(p.x, p.y - 11);
      ctx.lineTo(p.x + 10, p.y + 7);
      ctx.lineTo(p.x - 10, p.y + 7);
      ctx.fill();
    } else if (contact.kind === 'wreck') {
      ctx.moveTo(p.x - 7, p.y - 7);
      ctx.lineTo(p.x + 7, p.y + 7);
      ctx.moveTo(p.x + 7, p.y - 7);
      ctx.lineTo(p.x - 7, p.y + 7);
      ctx.stroke();
    } else {
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    const name = contactName(contact);
    ctx.strokeStyle = PALETTE.chart;
    ctx.lineWidth = 4;
    ctx.strokeText(name, p.x + 15, p.y + 1);
    ctx.fillText(name, p.x + 15, p.y + 1);
  }
}

function drawVessel({ ctx, camera }: MapView, vessel: Vessel): void {
  const p = camera.toScreen(vessel.position);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate((vessel.heading * Math.PI) / 180);
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.bezierCurveTo(9, -7, 8, 5, 6, 14);
  ctx.lineTo(-6, 14);
  ctx.bezierCurveTo(-8, 5, -9, -7, 0, -18);
  ctx.fillStyle = PALETTE.ink;
  ctx.strokeStyle = PALETTE.chart;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = PALETTE.chart;
  ctx.fillRect(-3, 1, 6, 7);
  ctx.restore();
}

function drawScale({ ctx, height, camera }: MapView): void {
  const step = gridStep(camera.scale);
  const length = step * camera.scale;
  const y = height - 14;
  ctx.strokeStyle = ctx.fillStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(14, y - 5);
  ctx.lineTo(14, y);
  ctx.lineTo(14 + length, y);
  ctx.lineTo(14 + length, y - 5);
  ctx.stroke();
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${step} nm`, 14, y - 10);
}
