import type { Point } from './geometry';
import type { World } from './world';

export type MarkKind = 'unknown' | 'depot' | 'vessel';

/** Spillerens egen markering på kartet. Den er et notat, og spillet retter den ikke. */
export interface Mark {
  id: number;
  position: Point;
  kind: MarkKind;
  /** Når den ble satt. */
  time: number;
}

export function addMark(world: World, position: Point, kind: MarkKind = 'unknown'): Mark {
  const id = Math.max(0, ...world.marks.map((m) => m.id)) + 1;
  const mark = { id, position, kind, time: world.time };
  world.marks.push(mark);
  return mark;
}

export function setMarkKind(world: World, id: number, kind: MarkKind): void {
  const mark = world.marks.find((m) => m.id === id);
  if (mark) mark.kind = kind;
}

export function removeMark(world: World, id: number): void {
  world.marks = world.marks.filter((m) => m.id !== id);
}
