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

/** I disse fanene retter et trykk på kartet verktøyet. I de andre setter det kursen til skipet. */
const TAP_AIMED: readonly Tool[] = ['infrared', 'weapons', 'drones'] satisfies Steerable[];

/** Verktøyet et trykk på kartet retter, eller null når trykket gjelder skipet. */
export function tapTarget(tool: Tool | null): Steerable | null {
  return tool !== null && TAP_AIMED.includes(tool) ? (tool as Steerable) : null;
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
