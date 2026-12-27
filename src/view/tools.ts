import { CONFIG } from '../sim/config';
import { aimDrone } from '../sim/drones';
import { aimInfrared } from '../sim/infrared';
import { aimMissile } from '../sim/missiles';
import { aimSector } from '../sim/radar';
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

/** Verktøyet et trykk på kartet retter når fanen åpnes. Uten et slikt setter trykket kursen. */
export const FIRST_AIM: Record<Tab, Tool | null> = {
  sensors: null,
  radio: null,
  weapons: 'missile',
};

/** Et verktøy spilleren kan peke med. Retningen sitter fast i skipet, og starter rett fram. */
interface Steering {
  /** Navnet i teksten nederst på kartet. */
  name: string;
  /** Vinkelen fra baugen. */
  offset: (world: World) => number;
  aim: (world: World, course: number) => void;
}

export const STEERING: Record<Tool, Steering> = {
  radar: { name: 'radarsektor', offset: (world) => world.radar.sector.offset, aim: aimSector },
  infrared: { name: 'infrarødt', offset: (world) => world.infrared.offset, aim: aimInfrared },
  missile: { name: 'missil', offset: (world) => world.launcher.offset, aim: aimMissile },
  drone: { name: 'drone', offset: (world) => world.hangar.offset, aim: aimDrone },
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
