import { CONFIG } from './config';
import { bearingTo, distance, turnBetween, type Point } from './geometry';
import { courseAt, offsetTo } from './vessel';
import type { World, WorldEvent } from './world';

/** En varmekilde i synsfeltet. Styrken antyder avstanden, men kilden er ukjent. */
export interface HeatSource {
  course: number;
  /** Fra 0 (så vidt synlig) til 1 (helt inntil). */
  strength: number;
}

interface Visible extends HeatSource {
  /** Husker når kilden sist var synlig. */
  memory: { lastHeat: number | null };
}

/** Sensoren sitter fast i skipet, så det er vinkelen fra baugen som huskes. */
export function aimInfrared(world: World, course: number): void {
  world.infrared.offset = offsetTo(world.vessel, course);
}

export function setInfrared(world: World, on: boolean): void {
  world.infrared.on = on;
}

/** Kursen sensoren peker nå. Den dreier med når skipet svinger. */
export function infraredCourse({ vessel, infrared }: World): number {
  return courseAt(vessel, infrared.offset);
}

function visible(world: World): Visible[] {
  if (!world.infrared.on) return [];
  const { depotRange, vesselRange, fieldOfView } = CONFIG.infrared;
  const { stranger } = world;
  const here = world.vessel.position;
  const aimedAt = infraredCourse(world);
  const sources: { position: Point; range: number; memory: Visible['memory'] }[] = [
    // Funne depoter er kjent, og ville bare forstyrret bildet.
    ...world.depots
      .filter((d) => d.track.number === null)
      .map((d) => ({ position: d.position, range: depotRange, memory: d.track })),
    ...(stranger.destroyed
      ? []
      : [{ position: stranger.vessel.position, range: vesselRange, memory: stranger.track }]),
    ...world.threats.map((t) => ({ position: t.position, range: vesselRange, memory: t })),
  ];
  return sources.flatMap(({ position, range, memory }) => {
    const course = bearingTo(here, position);
    const strength = 1 - distance(here, position) / range;
    const inView = Math.abs(turnBetween(aimedAt, course)) <= fieldOfView / 2;
    return strength > 0 && inView ? [{ course, strength, memory }] : [];
  });
}

export function heatSources(world: World): HeatSource[] {
  return visible(world)
    .map(({ course, strength }) => ({ course, strength }))
    .sort((a, b) => b.strength - a.strength);
}

/** Varsler når en kilde dukker opp, men ikke igjen hver gang spilleren dreier sensoren. */
export function watchHeat(world: World, events: WorldEvent[]): void {
  for (const { course, memory } of visible(world)) {
    const { lastHeat } = memory;
    if (lastHeat === null || world.time - lastHeat > CONFIG.infrared.forgetSeconds) {
      events.push({ type: 'heat', course });
    }
    memory.lastHeat = world.time;
  }
}
