import { CONFIG } from '../sim/config';
import { aimDrone, hangarCourse, setDroneDistance } from '../sim/drones';
import { aimInfrared, infraredCourse } from '../sim/infrared';
import { aimMissile, launcherCourse, setSeekDistance } from '../sim/missiles';
import { aimSector, sectorCourse } from '../sim/radar';
import { has, type Upgrade } from '../sim/upgrades';
import type { World } from '../sim/world';
import type { Lift } from './rollingScale';

/** Verktøyene med eget bilde på kartet. */
export type Tool = 'radar' | 'infrared' | 'missile' | 'drone';
export type Tab = 'sensors' | 'radio' | 'weapons';

/** Verktøyene i hver fane. Alle vises på kartet samtidig, i hver sin farge. */
export const TAB_TOOLS: Record<Tab, readonly Tool[]> = {
  sensors: ['radar', 'infrared'],
  radio: [],
  weapons: ['missile', 'drone'],
};

/** Verktøyene i fanen som skipet har fått. Resten er låst. */
export function toolsIn(tab: Tab, world: World): Tool[] {
  return TAB_TOOLS[tab].filter((tool) => has(world, tool));
}

export const UPGRADE_NAMES: Record<Upgrade, string> = {
  listening: 'Listening',
  infrared: 'Infrared',
  radar: 'Radar',
  missile: 'Missiles',
  drone: 'Drones',
  guns: 'Guns',
  hull: 'Armour',
};

/** Et verktøy gradeskiva kan kobles til. Retningen sitter fast i skipet, og starter rett fram. */
interface Steering {
  /** Navnet på skiva. */
  name: string;
  /** Fargen på skiva og raden i panelet. På kartet er den mørkere, så den synes mot landskapet. */
  color: string;
  course: (world: World) => number;
  aim: (world: World, course: number) => void;
  /** Avstanden, for verktøy der den også velges med skiva. */
  distance?: (world: World) => Lift;
  stretch?: (world: World, miles: number) => void;
}

const { missiles, drones } = CONFIG;

export const STEERING: Record<Tool, Steering> = {
  radar: { name: 'Radar', color: '#ffd23e', course: sectorCourse, aim: aimSector },
  infrared: { name: 'Infrared', color: '#ff9a3c', course: infraredCourse, aim: aimInfrared },
  missile: {
    name: 'Missile',
    color: '#ff6a55',
    course: launcherCourse,
    aim: aimMissile,
    distance: ({ launcher }) => ({
      min: missiles.minSeekFrom,
      max: missiles.maxSeekFrom,
      step: missiles.seekStep,
      value: launcher.seekFrom,
    }),
    stretch: setSeekDistance,
  },
  drone: {
    name: 'Drone',
    color: '#5cc8ea',
    course: hangarCourse,
    aim: aimDrone,
    distance: ({ hangar }) => ({
      min: drones.minDistance,
      max: drones.maxDistance,
      step: drones.distanceStep,
      value: hangar.distance,
    }),
    stretch: setDroneDistance,
  },
};

/** Så langt fra skipet når verktøyet, i nautiske mil. */
export function toolReach(tool: Tool, world: World): number {
  const { radar, launcher, hangar } = world;
  if (tool === 'radar') return radar.reach;
  if (tool === 'infrared') return CONFIG.infrared.vesselRange;
  if (tool === 'missile') return launcher.seekFrom + missiles.seekLength + missiles.seekerRange;
  return hangar.distance + drones.sightRange;
}
