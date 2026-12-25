import { CONFIG } from '../sim/config';
import type { Point } from '../sim/geometry';

const { width: WORLD_W, height: WORLD_H } = CONFIG.world;
const PADDING = 10;
const MAX_ZOOM = 6;

/** Oversetter mellom kartet (km) og skjermen (CSS-piksler). */
export class Camera {
  private viewW = 1;
  private viewH = 1;
  private zoom = 1;
  private center: Point = { x: WORLD_W / 2, y: WORLD_H / 2 };

  resize(width: number, height: number): void {
    this.viewW = Math.max(1, width);
    this.viewH = Math.max(1, height);
    this.clamp();
  }

  /** Piksler per km. */
  get scale(): number {
    const fit = Math.min(
      (this.viewW - 2 * PADDING) / WORLD_W,
      (this.viewH - 2 * PADDING) / WORLD_H,
    );
    return Math.max(0.05, fit) * this.zoom;
  }

  get isZoomed(): boolean {
    return this.zoom > 1.01;
  }

  toScreen(p: Point): Point {
    return {
      x: (p.x - this.center.x) * this.scale + this.viewW / 2,
      y: (p.y - this.center.y) * this.scale + this.viewH / 2,
    };
  }

  toWorld(p: Point): Point {
    return {
      x: (p.x - this.viewW / 2) / this.scale + this.center.x,
      y: (p.y - this.viewH / 2) / this.scale + this.center.y,
    };
  }

  pan(dx: number, dy: number): void {
    this.center = { x: this.center.x - dx / this.scale, y: this.center.y - dy / this.scale };
    this.clamp();
  }

  /** Zoomer slik at punktet under fingrene blir liggende. */
  zoomAt(screen: Point, factor: number): void {
    const before = this.toWorld(screen);
    this.zoom = Math.min(MAX_ZOOM, Math.max(1, this.zoom * factor));
    const after = this.toWorld(screen);
    this.center = {
      x: this.center.x + before.x - after.x,
      y: this.center.y + before.y - after.y,
    };
    this.clamp();
  }

  reset(): void {
    this.zoom = 1;
    this.clamp();
  }

  private clamp(): void {
    const axis = (value: number, world: number, view: number) => {
      const half = (view / 2 - PADDING) / this.scale;
      return half * 2 >= world ? world / 2 : Math.min(world - half, Math.max(half, value));
    };
    this.center = {
      x: axis(this.center.x, WORLD_W, this.viewW),
      y: axis(this.center.y, WORLD_H, this.viewH),
    };
  }
}
