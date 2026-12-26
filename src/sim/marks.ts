import type { Point } from './geometry';
import type { World } from './world';

export type MarkKind = 'unknown' | 'depot' | 'vessel';

/** En markering på kartet. Spillerens egne er notater, og spillet retter dem ikke. */
export interface Mark {
  id: number;
  position: Point;
  kind: MarkKind;
  /** Når den ble satt. */
  time: number;
  /** Depotet radioen har gitt ruta til. Null når spilleren har satt markeringen selv. */
  depot: number | null;
}

export function addMark(world: World, position: Point, kind: MarkKind = 'unknown', depot: number | null = null): Mark {
  const id = Math.max(0, ...world.marks.map((m) => m.id)) + 1;
  const mark = { id, position, kind, time: world.time, depot };
  world.marks.push(mark);
  return mark;
}

export function setMarkKind(world: World, id: number, kind: MarkKind): void {
  const mark = world.marks.find((m) => m.id === id);
  // Endrer spilleren en markering fra radioen, blir den et eget notat.
  if (mark) Object.assign(mark, { kind, depot: null });
}

/** Når et depot er sett, står det selv på kartet, og markeringen fra radioen er overflødig. */
export function clearSeenMarks(world: World): void {
  world.marks = world.marks.filter(
    ({ depot }) => depot === null || world.depots[depot].track.number === null,
  );
}

export function removeMark(world: World, id: number): void {
  world.marks = world.marks.filter((m) => m.id !== id);
}
