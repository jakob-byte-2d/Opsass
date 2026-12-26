import { CONFIG } from '../sim/config';
import { aimDrone, hangarCourse } from '../sim/drones';
import { aimInfrared, infraredCourse } from '../sim/infrared';
import { aimMissile, launcherCourse } from '../sim/missiles';
import { aimSector, sectorCourse } from '../sim/radar';
import type { World } from '../sim/world';

/** Instrumentene som har noe å vise på kartet. */
export type Tool = 'radar' | 'listening' | 'infrared' | 'weapons' | 'drones' | 'jammer';

/** Verktøyet som hører til hvert panel. Styring har kursstripa. */
const PANELS: Record<string, Tool | undefined> = {
  'panel-radar': 'radar',
  'panel-listening': 'listening',
  'panel-infrared': 'infrared',
  'panel-weapons': 'weapons',
  'panel-drones': 'drones',
  'panel-jammer': 'jammer',
};

export function toolOf(panel: string): Tool | null {
  return PANELS[panel] ?? null;
}

/** Et verktøy spilleren kan peke med. Retningen sitter fast i skipet, og starter rett fram. */
interface Steering {
  course: (world: World) => number;
  aim: (world: World, course: number) => void;
}

export const STEERING = {
  radar: { course: sectorCourse, aim: aimSector },
  infrared: { course: infraredCourse, aim: aimInfrared },
  weapons: { course: launcherCourse, aim: aimMissile },
  drones: { course: hangarCourse, aim: aimDrone },
} satisfies Partial<Record<Tool, Steering>>;

export type Steerable = keyof typeof STEERING;

/** Retningen som kan dras på kartet nå. Radaren har en retning bare med sektor. */
export function steerableCourse(tool: Tool | null, world: World): number | null {
  if (tool === null || !isSteerable(tool)) return null;
  if (tool === 'radar' && !world.radar.sector.on) return null;
  if (tool === 'infrared' && !world.infrared.on) return null;
  return STEERING[tool].course(world);
}

export function isSteerable(tool: Tool): tool is Steerable {
  return tool in STEERING;
}

/** Om verktøyet viser noe på kartet også når en annen fane er åpen. */
export function isRunning(tool: Tool, world: World): boolean {
  if (tool === 'radar') return world.radar.on;
  if (tool === 'infrared') return world.infrared.on;
  return tool === 'jammer' && world.jammer.on;
}

/** Så langt fra skipet når verktøyet, i nautiske mil. Null når det ikke har noen fast avstand. */
export function toolReach(tool: Tool, world: World): number | null {
  const { radar, launcher, hangar } = world;
  const { infrared, missiles, drones, jammer } = CONFIG;
  if (tool === 'listening') return null;
  if (tool === 'radar') return radar.reach;
  if (tool === 'infrared') return infrared.vesselRange;
  if (tool === 'weapons') return launcher.seekFrom + missiles.seekLength + missiles.seekerRange;
  if (tool === 'jammer') return jammer.range;
  return hangar.distance + drones.sightRange;
}
