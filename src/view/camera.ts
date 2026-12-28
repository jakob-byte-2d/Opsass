import type { Point } from '../sim/geometry';

/** Så mange nautiske mil vises på skjermens korteste side før spilleren zoomer. */
const DEFAULT_SPAN = 28;
/** Langt nok ut til å se hele kartet, og en drone helt ute. */
const MIN_ZOOM = 0.07;
/** Så tett på at skipet fyller det meste av kartet. */
const MAX_ZOOM = 5;

/** Luft rundt et punkt som skal synes, med plass til knappene nederst. */
const REVEAL_MARGIN = { x: 40, y: 90 };

/** Luft mellom det lengste siktet og kanten av kartet. */
const PEEK_MARGIN = 16;

/** Oversetter mellom kartet (nautiske mil) og skjermen (CSS-piksler). */
export class Camera {
  center: Point = { x: 0, y: 0 };
  /** Følger skipet til spilleren drar i kartet. */
  following = true;
  private width = 1;
  private height = 1;
  private zoom = 1;
  /** Utsnittet spilleren hadde før `peek`. */
  private home: { center: Point; following: boolean; zoom: number } | null = null;
  /** Zoomen spilleren hadde før `overview`. */
  private closeZoom: number | null = null;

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

  /**
   * Viser alt innen `miles` fra skipet, til `endPeek`. Bare avstanden teller, så kartet ligger
   * rolig mens et sikte dreies.
   */
  peek(vessel: Point, miles: number): void {
    this.home ??= { center: this.center, following: this.following, zoom: this.zoom };
    this.following = true;
    this.center = vessel;
    const side = Math.min(this.width, this.height);
    const fit = ((side / 2 - PEEK_MARGIN) / miles) * (DEFAULT_SPAN / side);
    this.zoom = Math.max(MIN_ZOOM, Math.min(this.home.zoom, fit));
  }

  /** Viser hele kartet, `miles` langt og bredt med midten i 0, så spilleren kan planlegge ruta. */
  overview(miles: number): void {
    this.endPeek();
    this.closeZoom ??= this.zoom;
    this.following = false;
    this.center = { x: 0, y: 0 };
    const side = Math.min(this.width, this.height);
    this.zoom = Math.max(MIN_ZOOM, ((side - 2 * PEEK_MARGIN) / miles) * (DEFAULT_SPAN / side));
  }

  /** Følger skipet igjen, med zoomen fra før hele kartet ble vist. */
  follow(): void {
    this.following = true;
    if (this.closeZoom !== null) this.zoom = this.closeZoom;
    this.closeZoom = null;
  }

  /** Tilbake til utsnittet før `peek`, hvis ikke spilleren har flyttet kartet selv. */
  endPeek(): void {
    if (this.home) Object.assign(this, this.home);
    this.home = null;
  }

  /** Følger skipet, og zoomer ut akkurat så langt at punktet synes. */
  reveal(vessel: Point, p: Point): void {
    this.endPeek();
    this.follow();
    this.center = vessel;
    const at = this.toScreen(p);
    const fit = (offset: number, size: number, margin: number) =>
      Math.max(size / 2 - margin, size / 8) / Math.max(1, Math.abs(offset - size / 2));
    const factor = Math.min(
      1,
      fit(at.x, this.width, REVEAL_MARGIN.x),
      fit(at.y, this.height, REVEAL_MARGIN.y),
    );
    this.zoom = Math.max(MIN_ZOOM, this.zoom * factor);
  }

  pan(dx: number, dy: number): void {
    this.home = null;
    this.following = false;
    this.center = { x: this.center.x - dx / this.scale, y: this.center.y - dy / this.scale };
  }

  /** Punktet under fingrene blir liggende, eller skipet når kameraet følger det. */
  zoomAt(screen: Point, factor: number): void {
    this.home = this.closeZoom = null;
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
