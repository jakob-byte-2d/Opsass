import { CONFIG } from './config';
import type { World } from './world';

/** Systemene skipet kan få. Radioen er om bord fra start, og er derfor ikke med. */
export type Upgrade = 'listening' | 'infrared' | 'radar' | 'missile' | 'drone' | 'guns' | 'hull';

/** Det første depotet på reisen gir alltid dette, sammen med nøkkelen til fiendens kode. */
export const FIRST_UPGRADE: Upgrade = 'listening';
/** Resten fordeles tilfeldig på depotene videre nordover. */
export const LATER_UPGRADES: readonly Upgrade[] = ['infrared', 'radar', 'missile', 'drone', 'guns', 'hull'];

export function has(world: World, upgrade: Upgrade): boolean {
  return world.upgrades.includes(upgrade);
}

/** Setter inn et system, med det som følger med. */
export function install(world: World, upgrade: Upgrade): void {
  if (has(world, upgrade)) return;
  world.upgrades.push(upgrade);
  if (upgrade === 'listening') world.coded.hasKey = true;
  if (upgrade === 'missile') world.launcher.stock += CONFIG.missiles.startStock;
  if (upgrade === 'guns') world.guns.stock += CONFIG.guns.startStock;
  if (upgrade === 'drone') world.hangar.ready += CONFIG.drones.count;
  if (upgrade === 'hull') {
    world.hull += CONFIG.hull.reinforced - world.maxHull;
    world.maxHull = CONFIG.hull.reinforced;
    world.decoys.stock += CONFIG.hull.decoys;
  }
}

/** Et nytt depot fyller på det skipet alt har, og reparerer alt. Sier om noe ble reparert. */
export function resupply(world: World): boolean {
  if (has(world, 'missile')) world.launcher.stock += CONFIG.missiles.depotStock;
  if (has(world, 'guns')) world.guns.stock += CONFIG.guns.depotStock;
  if (world.hull === world.maxHull) return false;
  world.hull = world.maxHull;
  world.damaged = false;
  world.vessel.maxSpeed = CONFIG.fullSpeed;
  return true;
}
