import type { Point } from '../sim/geometry';

/** Så mange nautiske mil vises på skjermens korteste side før spilleren zoomer. */
const DEFAULT_SPAN = 9;
/** Langt nok ut til å se hele rekkevidden med full tank. */
const MIN_ZOOM = 0.04;
const MAX_ZOOM = 5;

/** Oversetter mellom kartet (nautiske mil) og skjermen (CSS-piksler). */
export class Camera {
  center: Point = { x: 0, y: 0 };
  /** Følger skipet til spilleren drar i kartet. */
  following = true;
  private width = 1;
  private height = 1;
  private zoom = 1;

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
  }

  /** Piksler per nautisk mil. */
  get scale(): number {
    return (Math.min(this.width, this.height) / DEFAULT_SPAN) * this.zoom;
  }

  toScreen(p: Point): Point {
    return {
      x: (p.x - this.center.x) * this.scale + this.width / 2,
      y: (p.y - this.center.y) * this.scale + this.height / 2,
    };
  }

  toWorld(p: Point): Point {
    return {
      x: (p.x - this.width / 2) / this.scale + this.center.x,
      y: (p.y - this.height / 2) / this.scale + this.center.y,
    };
  }

  pan(dx: number, dy: number): void {
    this.following = false;
    this.center = { x: this.center.x - dx / this.scale, y: this.center.y - dy / this.scale };
  }

  /** Zoomer ut til en sirkel rundt midten får plass, men aldri inn. */
  fit(radius: number): void {
    const wanted = DEFAULT_SPAN / (radius * 2.1);
    this.zoom = Math.max(MIN_ZOOM, Math.min(this.zoom, wanted));
  }

  /** Punktet under fingrene blir liggende, eller skipet når kameraet følger det. */
  zoomAt(screen: Point, factor: number): void {
    const before = this.toWorld(screen);
    this.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.zoom * factor));
    if (this.following) return;
    const after = this.toWorld(screen);
    this.center = {
      x: this.center.x + before.x - after.x,
      y: this.center.y + before.y - after.y,
    };
  }
}
