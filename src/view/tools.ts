import { CONFIG } from '../sim/config';
import { aimDrone, hangarCourse } from '../sim/drones';
import { aimInfrared, infraredCourse } from '../sim/infrared';
import { aimMissile, launcherCourse } from '../sim/missiles';
import { aimSector, sectorCourse } from '../sim/radar';
import type { World } from '../sim/world';

/** Verktøyene med eget bilde på kartet. */
export type Tool = 'radar' | 'infrared' | 'missile' | 'drone';
export type Tab = 'sensors' | 'radio' | 'weapons';

/** Verktøyene i hver fane. Alle vises på kartet samtidig, i hver sin farge. */
export const TAB_TOOLS: Record<Tab, readonly Tool[]> = {
  sensors: ['radar', 'infrared'],
  radio: [],
  weapons: ['missile', 'drone'],
};

/** Et verktøy gradeskiva kan kobles til. Retningen sitter fast i skipet, og starter rett fram. */
interface Steering {
  /** Navnet på skiva. */
  name: string;
  /** Fargen på skiva og raden i panelet. På kartet er den mørkere, så den synes mot landskapet. */
  color: string;
  course: (world: World) => number;
  aim: (world: World, course: number) => void;
}

export const STEERING: Record<Tool, Steering> = {
  radar: { name: 'Radar', color: '#ffd23e', course: sectorCourse, aim: aimSector },
  infrared: { name: 'Infrarødt', color: '#ff9a3c', course: infraredCourse, aim: aimInfrared },
  missile: { name: 'Missil', color: '#ff6a55', course: launcherCourse, aim: aimMissile },
  drone: { name: 'Drone', color: '#5cc8ea', course: hangarCourse, aim: aimDrone },
};

/** Så langt fra skipet når verktøyet, i nautiske mil. */
export function toolReach(tool: Tool, world: World): number {
  const { radar, launcher, hangar } = world;
  const { infrared, missiles, drones } = CONFIG;
  if (tool === 'radar') return radar.reach;
  if (tool === 'infrared') return infrared.vesselRange;
  if (tool === 'missile') return launcher.seekFrom + missiles.seekLength + missiles.seekerRange;
  return hangar.distance + drones.sightRange;
}
