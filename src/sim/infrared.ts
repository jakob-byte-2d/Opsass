import { CONFIG } from './config';
import { bearingTo, distance, turnBetween, type Point } from './geometry';
import { has } from './upgrades';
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

/** Kursen sensoren peker nå. Den dreier med når skipet svinger. */
export function infraredCourse({ vessel, infrared }: World): number {
  return courseAt(vessel, infrared.offset);
}

function visible(world: World): Visible[] {
  if (!has(world, 'infrared')) return [];
  const { vesselRange, fieldOfView } = CONFIG.infrared;
  const { stranger, mission } = world;
  const here = world.vessel.position;
  const aimedAt = infraredCourse(world);
  // Depotene er kjent, og ville bare forstyrret bildet.
  const sources: { position: Point; memory: Visible['memory']; range?: number }[] = [
    ...(stranger.destroyed
      ? []
      : [{ position: stranger.vessel.position, memory: stranger.track }]),
    ...world.threats.map((t) => ({ position: t.position, memory: t })),
    ...(mission.aboardAt === null
      ? [{ position: mission.soldier, memory: mission, range: CONFIG.mission.heatRange }]
      : []),
  ];
  return sources.flatMap(({ position, memory, range = vesselRange }) => {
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
