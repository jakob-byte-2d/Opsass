import { CONFIG } from '../sim/config';
import { knownStations } from '../sim/stations';
import type { World } from '../sim/world';
import type { Point } from '../sim/geometry';
import type { Camera } from './camera';
import { hash } from './city';
import type { MapView } from './drawMap';
import { SHADOW, leafy, tone } from './photo';

/**
 * Anleggene i flyfotoet: basen, depotene og radarstasjonene. De ligger oppå flisene i stedet for i dem,
 * så bildet aldri røper en stasjon spilleren ikke har funnet. Mål er i nautiske mil.
 */

/** Så langt når ryddingen rundt hvert slags anlegg. */
export const FACILITY_RADIUS = { base: 4.5, depot: 2.85, station: 2.55 } as const;
type Kind = keyof typeof FACILITY_RADIUS;

/** Delene er tegnet i mindre mål enn anlegget får på kartet. */
const GROWTH = 1.5;

/** Mindre enn dette, i piksler, er anlegget bare en flekk, og tegnet på kartet sier hva det er. */
const VISIBLE = 5;
/** Tegnet på kartet løftes gradvis fra midten til over anlegget når anlegget er mellom disse, i piksler. */
const LIFT = { from: 10, to: 22 };
const SIGN = 18;
/**
 * Så langt fra midten kan tegnet stå, i nautiske mil. Spilleren styrer mot tegnet, så skipet må være
 * godt innenfor rekkevidde når det er der. En stasjon skal ingen legge til ved.
 */
export const SIGN_REACH: Record<Kind, number> = {
  base: CONFIG.mission.homeRange * 0.6,
  depot: CONFIG.depots.dockRange * 0.6,
  station: Infinity,
};

const GROUND = tone(126);
const WORN = tone(146);
const PAVED = tone(172);
const SHADE = tone(10, 0.55);
const DARK = tone(38);
const STEEL = tone(186);
const PAINT = tone(236);

/** Der tegnet til et anlegg skal stå på skjermen. */
export function signPlace(camera: Camera, position: Point, kind: Kind): Point {
  const p = camera.toScreen(position);
  const radius = FACILITY_RADIUS[kind] * camera.scale;
  const share = Math.min(1, Math.max(0, (radius - LIFT.from) / (LIFT.to - LIFT.from)));
  return { x: p.x, y: p.y - share * Math.min(radius + SIGN, SIGN_REACH[kind] * camera.scale) };
}

export function drawFacilities(view: MapView, world: World): void {
  draw(view, world.mission.base, 'base');
  for (const { position } of world.depots) draw(view, position, 'depot');
  for (const { position } of knownStations(world)) draw(view, position, 'station');
}

function draw({ ctx, camera, width, height }: MapView, position: Point, kind: Kind): void {
  const p = camera.toScreen(position);
  const radius = FACILITY_RADIUS[kind] * camera.scale;
  const margin = radius * 1.3;
  if (radius < VISIBLE || p.x < -margin || p.y < -margin || p.x > width + margin || p.y > height + margin) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(camera.scale, camera.scale);
  // Hvert anlegg ligger litt ulikt, men alltid likt på samme sted.
  const id = Math.round(position.x * 10) * 31 + Math.round(position.y * 10);
  const turn = (hash(id, 1, 7) - 0.5) * 0.9;
  ctx.fillStyle = GROUND;
  leafy(ctx, 0, 0, FACILITY_RADIUS[kind], id);
  ctx.fillStyle = WORN;
  leafy(ctx, 0, 0, FACILITY_RADIUS[kind] * 0.8, id + 1);
  ctx.rotate(turn);
  // Skyggene faller samme vei som i resten av bildet, uansett hvordan anlegget er snudd.
  const shadow = {
    x: SHADOW.x * Math.cos(turn) + SHADOW.y * Math.sin(turn),
    y: SHADOW.y * Math.cos(turn) - SHADOW.x * Math.sin(turn),
  };
  ctx.scale(GROWTH, GROWTH);
  PARTS[kind](new Site(ctx, shadow));
  ctx.restore();
}

const PARTS: Record<Kind, (site: Site) => void> = {
  base(site) {
    site.road([[-2.7, 0.5], [2.7, 0.5]], 0.34);
    site.road([[0.2, -2.6], [0.2, 2.6]], 0.34);
    site.pad(0.2, 0.5, 1.05);
    for (const x of [-2, -1.25]) site.hangar(x, -1.2, 0.6, 1.5);
    site.hangar(1.75, -1.15, 0.9, 1.1);
    for (const x of [-1.9, -1.35, -0.8]) site.tank(x, 1.75, 0.22);
    site.block(1.6, 1.75, 0.5, 0.36, 0.3);
    site.block(2.15, 1.7, 0.3, 0.5, 0.2);
    site.mast(1.15, -1.75, 1.3);
    site.fence(2.45);
  },
  depot(site) {
    site.road([[0, 0.45], [0, 1.8]], 0.26);
    site.pad(0, 0.35, 0.68);
    site.hangar(-1.05, -0.75, 0.6, 0.95);
    site.block(0.05, -1.05, 0.5, 0.34, 0.22);
    for (const [x, y] of [[0.8, -0.95], [1.15, -0.5], [1.2, 0]] as const) site.tank(x, y, 0.2);
    for (const [x, y] of [[-1.15, 0.6], [-0.95, 0.6], [-1.15, 0.82], [-0.95, 0.82]] as const) site.block(x, y, 0.15, 0.15, 0.1);
    site.fence(1.5);
  },
  station(site) {
    site.road([[0, 0.5], [0, 1.6]], 0.2);
    site.dish(0, -0.1, 0.72);
    site.mast(-1, 0.7, 1.2);
    site.mast(1.05, 0.55, 1.2);
    site.block(0.6, 0.95, 0.42, 0.28, 0.2);
    site.block(-0.45, 0.98, 0.3, 0.26, 0.16);
    site.fence(1.35);
  },
};

/** Tegner delene av ett anlegg, med skygge. */
class Site {
  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    private readonly shadow: Point,
  ) {}

  road(points: [number, number][], width: number): void {
    this.line(points, width, PAVED);
  }

  /** En landingsplass med ring og kryss. */
  pad(x: number, y: number, radius: number): void {
    this.disc(x, y, radius, tone(92));
    this.ring(x, y, radius * 0.94, 0.05, PAINT);
    this.ring(x, y, radius * 0.5, 0.06, PAINT);
    for (const [u, v] of [[1, 0], [0, 1]]) {
      const reach = radius * 0.3;
      this.line([[x - u * reach, y - v * reach], [x + u * reach, y + v * reach]], 0.08, PAINT);
    }
  }

  /** En lang hall med buet tak. */
  hangar(x: number, y: number, width: number, depth: number): void {
    const { ctx } = this;
    this.cast(x, y, width, depth, 0.35);
    const roof = ctx.createLinearGradient(x - width / 2, 0, x + width / 2, 0);
    for (const [at, brightness] of [[0, 150], [0.35, 214], [1, 84]]) roof.addColorStop(at, tone(brightness));
    ctx.fillStyle = roof;
    ctx.fillRect(x - width / 2, y - depth / 2, width, depth);
    for (let i = 1; i < 6; i++) {
      const at = y - depth / 2 + (i / 6) * depth;
      this.line([[x - width / 2, at], [x + width / 2, at]], 0.02, DARK);
    }
    ctx.fillStyle = DARK;
    ctx.fillRect(x - width * 0.4, y + depth / 2, width * 0.8, 0.1);
  }

  block(x: number, y: number, width: number, depth: number, height: number): void {
    const { ctx } = this;
    this.cast(x, y, width, depth, height);
    ctx.fillStyle = tone(196);
    ctx.fillRect(x - width / 2, y - depth / 2, width, depth);
    ctx.fillStyle = tone(60);
    ctx.fillRect(x - width / 2, y + depth / 2, width, height * 0.3);
  }

  tank(x: number, y: number, radius: number): void {
    this.disc(x + this.shadow.x * 0.3, y + this.shadow.y * 0.3, radius, SHADE);
    this.disc(x, y, radius, STEEL);
    this.ring(x, y, radius * 0.92, 0.03, DARK);
    this.disc(x - radius * 0.25, y - radius * 0.25, radius * 0.3, PAINT);
  }

  /** Masten synes mest på skyggen, som på ekte flyfoto. */
  mast(x: number, y: number, height: number): void {
    this.line([[x, y], [x + this.shadow.x * height, y + this.shadow.y * height]], 0.07, tone(10, 0.7));
    this.disc(x, y, 0.14, DARK);
    this.disc(x, y, 0.08, PAINT);
  }

  /** En stor parabol på et rundt fundament. */
  dish(x: number, y: number, radius: number): void {
    const { ctx } = this;
    this.disc(x, y, radius * 1.15, tone(104));
    this.disc(x + this.shadow.x * 0.5, y + this.shadow.y * 0.5, radius, SHADE);
    const bowl = ctx.createRadialGradient(x + radius * 0.35, y + radius * 0.3, 0, x, y, radius);
    for (const [at, brightness] of [[0, 235], [0.6, 176], [1, 112]]) bowl.addColorStop(at, tone(brightness));
    ctx.fillStyle = bowl;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    for (const share of [0.35, 0.68]) this.ring(x, y, radius * share, 0.02, tone(70, 0.7));
    for (let i = 0; i < 6; i++) {
      const turn = (i / 6) * Math.PI * 2;
      this.line([[x, y], [x + Math.cos(turn) * radius, y + Math.sin(turn) * radius]], 0.02, tone(70, 0.7));
    }
    this.ring(x, y, radius, 0.06, PAINT);
    this.disc(x, y, radius * 0.14, DARK);
  }

  /** Et gjerde med stolper. */
  fence(reach: number): void {
    const { ctx } = this;
    ctx.setLineDash([0.12, 0.08]);
    ctx.strokeStyle = tone(50, 0.8);
    ctx.lineWidth = 0.05;
    ctx.strokeRect(-reach, -reach * 0.92, reach * 2, reach * 1.84);
    ctx.setLineDash([]);
  }

  private cast(x: number, y: number, width: number, depth: number, height: number): void {
    this.ctx.fillStyle = SHADE;
    this.ctx.fillRect(x - width / 2 + this.shadow.x * height, y - depth / 2 + this.shadow.y * height, width, depth);
  }

  private disc(x: number, y: number, radius: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.arc(x, y, radius, 0, Math.PI * 2);
    this.ctx.fill();
  }

  private ring(x: number, y: number, radius: number, width: number, color: string): void {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.beginPath();
    this.ctx.arc(x, y, radius, 0, Math.PI * 2);
    this.ctx.stroke();
  }

  private line(points: [number, number][], width: number, color: string): void {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.beginPath();
    for (const [x, y] of points) this.ctx.lineTo(x, y);
    this.ctx.stroke();
  }
}
