import { CONFIG } from './config';
import type { Point } from './geometry';

/** Rutenettet på kartet: kolonner A til X fra vest og rader 1 til 24 fra nord. */
export interface Cell {
  column: number;
  row: number;
}

const { cellSize, cells } = CONFIG.grid;
const FIRST = (-cells / 2) * cellSize;

export function cellOf(point: Point): Cell {
  const index = (value: number) =>
    Math.min(cells - 1, Math.max(0, Math.floor((value - FIRST) / cellSize)));
  return { column: index(point.x), row: index(point.y) };
}

/** Det nordvestre hjørnet av ruta. */
export function cellCorner({ column, row }: Cell): Point {
  return { x: FIRST + column * cellSize, y: FIRST + row * cellSize };
}

export function cellCenter(cell: Cell): Point {
  const { x, y } = cellCorner(cell);
  return { x: x + cellSize / 2, y: y + cellSize / 2 };
}

export function columnName(column: number): string {
  return String.fromCharCode('A'.charCodeAt(0) + column);
}

export function rowName(row: number): string {
  return String(row + 1);
}
