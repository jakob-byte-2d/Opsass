import { say } from './codes';
import { CONFIG } from './config';
import { bearingTo, distance, normalizeCourse, pointAlong, turnBetween, type Point } from './geometry';
import { random, randomBetween } from './random';
import { has } from './upgrades';
import { afloat, damageVessel, isOver, type Stranger, type World, type WorldEvent } from './world';

/** Et missil som er skutt mot spilleren. */
export interface Threat {
  /** Skipet som skjøt. */
  firedBy: number;
  position: Point;
  course: number;
  seekFrom: number;
  travelled: number;
  phase: 'cruising' | 'seeking' | 'locked';
  /** Narremålet det flyr mot, hvis det er lurt. */
  fooledBy: Point | null;
  /** Narremål det alt har gjennomskuet. */
  ignores: number[];
  /** Om det har gitt ekko på radaren. */
  echoed: boolean;
  /** Kursen mot missilet i varselet spilleren fikk. Null før det. */
  warned: number | null;
  lastHeat: number | null;
}

/** Et narremål henger der det ble sluppet, mens skipet flyr videre. */
export interface Decoy {
  id: number;
  position: Point;
  until: number;
}

/** Det spilleren vet om et missil på vei. Radaren viser det bare som et ekko. */
export interface KnownThreat {
  /** Kursen mot missilet, slik spilleren sist fikk den. */
  course: number;
  /** Retningen til søkeren når den høres. */
  heard: number | null;
  /** Hvor det er når skipet eller en drone ser det. */
  position: Point | null;
}

const config = CONFIG.threats;

/** Skyter mot det det fremmede skipet tror er spilleren, hvis det er klart til det. */
export function returnFire(world: World, stranger: Stranger, clue: 'heard' | 'seen', course: number): void {
  if (!stranger.hunt || stranger.destroyed || stranger.stock === 0) return;
  if (world.time - stranger.hunt.since < config.aimSeconds) return;
  if (world.time < stranger.reloadedAt) return;
  const from = stranger.vessel.position;
  // En peiling gir ikke avstand, så da må det gjette.
  const miles =
    clue === 'seen'
      ? distance(from, world.vessel.position)
      : randomBetween(world, config.guessMin, config.guessMax);
  stranger.stock -= 1;
  stranger.reloadedAt = world.time + config.reloadSeconds;
  say(world, 'missile', stranger);
  world.threats.push({
    firedBy: stranger.id,
    position: from,
    course,
    seekFrom: Math.max(0, miles - config.seekerRange),
    travelled: 0,
    phase: 'cruising',
    fooledBy: null,
    ignores: [],
    echoed: false,
    warned: null,
    lastHeat: null,
  });
}

export function dropDecoy(world: World): void {
  if (world.decoys.stock === 0 || isOver(world)) return;
  world.decoys.stock -= 1;
  world.decoys.burning.push({
    id: world.time * 10 + world.decoys.stock,
    position: world.vessel.position,
    until: world.time + config.decoySeconds,
  });
}

export function advanceThreats(world: World, events: WorldEvent[]): void {
  world.decoys.burning = world.decoys.burning.filter((d) => world.time < d.until);
  world.threats = world.threats.filter((threat) => fly(world, threat, events));
  for (const threat of world.threats) {
    if (threat.warned !== null) continue;
    const { heard, position } = knowledge(world, threat);
    if (heard === null && !position && !threat.echoed) continue;
    threat.warned = bearingTo(world.vessel.position, threat.position);
    events.push({ type: 'incoming', course: threat.warned });
  }
}

function canSee(threat: Threat, target: Point): boolean {
  const angle = turnBetween(threat.course, bearingTo(threat.position, target));
  return (
    Math.abs(angle) <= config.seekerField / 2 &&
    distance(threat.position, target) <= config.seekerRange
  );
}

/** Flytter ett missil ett sekund, og sier om det fortsatt er i luften. */
function fly(world: World, threat: Threat, events: WorldEvent[]): boolean {
  const ship = world.vessel.position;
  if (threat.phase === 'cruising' && threat.travelled >= threat.seekFrom) threat.phase = 'seeking';
  if (threat.phase !== 'cruising' && !threat.fooledBy) {
    for (const decoy of world.decoys.burning) {
      if (threat.ignores.includes(decoy.id) || !canSee(threat, decoy.position)) continue;
      threat.ignores.push(decoy.id);
      if (random(world) < config.decoyChance) {
        threat.fooledBy = decoy.position;
        threat.phase = 'locked';
        break;
      }
    }
    if (!threat.fooledBy && canSee(threat, ship)) threat.phase = 'locked';
  }

  const target = threat.fooledBy ?? ship;
  if (threat.phase === 'locked') {
    const turn = turnBetween(threat.course, bearingTo(threat.position, target));
    const limit = config.turnPerSecond;
    threat.course = normalizeCourse(threat.course + Math.max(-limit, Math.min(limit, turn)));
  }
  const step = config.speed / 3600;
  threat.position = pointAlong(threat.position, threat.course, step);
  threat.travelled += step;

  if (threat.phase === 'locked' && distance(threat.position, target) <= config.hitRange) {
    // Et narremål hjelper ikke hvis skipet fortsatt er like ved.
    const isHit = distance(target, ship) <= config.blastRange;
    if (isHit) damageVessel(world, CONFIG.hull.missile, events);
    else events.push({ type: 'evaded' });
    report(world, threat, isHit ? 'hit' : 'missed');
    return false;
  }
  const reach =
    threat.seekFrom + config.seekLength + (threat.phase === 'locked' ? config.lockedLength : 0);
  if (threat.travelled < reach) return true;
  if (threat.warned !== null) events.push({ type: 'evaded' });
  report(world, threat, 'missed');
  return false;
}

/** Mannskapet som skjøt, sier hvordan det gikk. */
function report(world: World, { firedBy }: Threat, result: 'hit' | 'missed'): void {
  const stranger = afloat(world).find((s) => s.id === firedBy);
  if (stranger) say(world, result, stranger);
}

function knowledge(world: World, { position, phase }: Threat): Omit<KnownThreat, 'course'> {
  const here = world.vessel.position;
  const seen =
    distance(here, position) <= config.sightRange ||
    world.hangar.out.some((d) => distance(d.position, position) <= CONFIG.drones.sightRange);
  const audible =
    has(world, 'listening') && phase !== 'cruising' && distance(here, position) <= CONFIG.radar.exposureRange;
  return {
    heard: audible ? bearingTo(here, position) : null,
    position: seen ? position : null,
  };
}

/** Missilene spilleren er varslet om. */
export function knownThreats(world: World): KnownThreat[] {
  return world.threats.flatMap((threat) => {
    if (threat.warned === null) return [];
    const { heard, position } = knowledge(world, threat);
    const course = position ? bearingTo(world.vessel.position, position) : (heard ?? threat.warned);
    return [{ heard, position, course }];
  });
}
