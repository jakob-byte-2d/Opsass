import { createWorld, type World } from './world';

/**
 * Økes når et lagret spill ikke lenger kan fortsette etter en endring. Nye og fjernede felter i
 * et nytt kart oppdages uten dette, men ikke endringer i det som kommer til underveis.
 */
const VERSION = 1;

/** Hele spillet som tekst. */
export function packWorld(world: World): string {
  return JSON.stringify({ version: VERSION, world });
}

/** Spillet fra `packWorld`, eller null når teksten er ødelagt eller fra en utgave som ikke passer. */
export function unpackWorld(text: string): World | null {
  try {
    const { version, world } = JSON.parse(text);
    if (version !== VERSION || !Number.isInteger(world.seed)) return null;
    return fits(world, createWorld(world.seed)) ? world : null;
  } catch {
    return null;
  }
}

/** Om verdien har de samme feltene som mønsteret. Null kan stå for hva som helst, så det godtas. */
function fits(value: unknown, pattern: unknown): boolean {
  if (value === null || pattern === null) return true;
  if (typeof value !== typeof pattern || Array.isArray(value) !== Array.isArray(pattern)) return false;
  if (Array.isArray(value) && Array.isArray(pattern)) {
    return pattern.length === 0 || value.every((item) => fits(item, pattern[0]));
  }
  if (typeof value !== 'object') return true;
  const [fields, wanted] = [value, pattern] as Record<string, unknown>[];
  return Object.keys(wanted).every((key) => key in fields && fits(fields[key], wanted[key]));
}
