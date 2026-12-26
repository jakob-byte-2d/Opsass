import { CONFIG } from '../sim/config';
import { aimDrone, hangarCourse } from '../sim/drones';
import { aimInfrared, infraredCourse } from '../sim/infrared';
import { aimMissile, launcherCourse } from '../sim/missiles';
import { aimSector, sectorCourse } from '../sim/radar';
import type { World } from '../sim/world';

/** Det spilleren har valgt i Sensorer og Våpen. Hvert verktøy har sitt eget bilde på kartet. */
export type Tool = 'radar' | 'infrared' | 'missile' | 'drone';

/** Et verktøy spilleren kan peke med. Retningen sitter fast i skipet, og starter rett fram. */
interface Steering {
  course: (world: World) => number;
  aim: (world: World, course: number) => void;
}

export const STEERING: Record<Tool, Steering> = {
  radar: { course: sectorCourse, aim: aimSector },
  infrared: { course: infraredCourse, aim: aimInfrared },
  missile: { course: launcherCourse, aim: aimMissile },
  drone: { course: hangarCourse, aim: aimDrone },
};

/** Et trykk på kartet retter disse. Med de andre, og i Radio, setter det kursen til skipet. */
const TAP_AIMED: readonly Tool[] = ['infrared', 'missile', 'drone'];

/** Verktøyet et trykk på kartet retter, eller null når trykket gjelder skipet. */
export function tapTarget(tool: Tool | null): Tool | null {
  return tool !== null && TAP_AIMED.includes(tool) ? tool : null;
}

/** Så langt fra skipet når verktøyet, i nautiske mil. */
export function toolReach(tool: Tool, world: World): number {
  const { radar, launcher, hangar } = world;
  const { infrared, missiles, drones } = CONFIG;
  if (tool === 'radar') return radar.reach;
  if (tool === 'infrared') return infrared.vesselRange;
  if (tool === 'missile') return launcher.seekFrom + missiles.seekLength + missiles.seekerRange;
  return hangar.distance + drones.sightRange;
}
