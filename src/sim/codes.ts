import { CONFIG } from './config';
import { cellOf, type Cell } from './grid';
import { pickFrequency } from './radio';
import { randomBetween, type RandomSource } from './random';
import type { Station } from './stations';
import { afloat, type Stranger, type World, type WorldEvent } from './world';

/** Det en melding handler om. Ordene velges i visningen. */
export type ChatterKind =
  /** Rutine fra skipet og fra en radarstasjon. */
  | 'patrol'
  | 'station'
  /** En radarstasjon ser spilleren, og skipet svarer. */
  | 'tracked'
  | 'respond'
  /** Skipet hører radaren til spilleren, leter, ser spilleren eller gir opp. */
  | 'heard'
  | 'search'
  | 'spotted'
  | 'lost'
  /** Skipet undersøker hvor en drone kom fra, og finner ikke noe der. */
  | 'investigate'
  | 'clear'
  /** Skipet skyter, og ser hvordan det gikk. */
  | 'missile'
  | 'salvo'
  | 'hit'
  | 'missed'
  /** Skipet oppdager et missil fra spilleren. */
  | 'seeker'
  /** Et skip eller en stasjon oppdager en drone, og et skip skyter den ned. */
  | 'droneSeen'
  | 'drone';

/** Nummeret på skipet som snakker, eller en av stasjonene. */
export type Speaker = number | 'station';

/** En melding som er sendt. Nummeret inngår bare i koden som vises uten nøkkel. */
interface Transmission {
  time: number;
  speaker: Speaker;
  kind: ChatterKind;
  number: number;
  /** Ruta senderen er i, når den sier det. */
  cell: Cell | null;
  /** Retningen det som meldes, kom fra. */
  from: number | null;
}

/** Radioen til fienden, som skipene og stasjonene deler. */
export interface CodedStation {
  /** I kHz. */
  frequency: number;
  /** Når i syklusen rutinemeldingene kommer. */
  offset: number;
  /** Om spilleren har nøkkelen, som følger med det første depotet på reisen. */
  hasKey: boolean;
  /** Hvor mange meldinger av hvert slag hver av dem har sendt, og når den siste gikk. */
  sent: Record<string, { count: number; time: number }>;
  /** Sagt dette sekundet, men ikke mottatt ennå. */
  outbox: Transmission[];
  /** Meldingene spilleren har fanget opp, eldste først. */
  log: Transmission[];
}

/** Det spilleren vet om en melding. Uten nøkkelen er det bare koden. */
export interface Intercept {
  time: number;
  cipher: string;
  message: Pick<Transmission, 'speaker' | 'kind' | 'number' | 'cell' | 'from'> | null;
}

const config = CONFIG.codes;
/** Så ofte sier senderen hvor den er: hver gang, eller for eksempel hver andre. Resten sier det aldri. */
const TELLS_POSITION: Partial<Record<ChatterKind, number>> = config.tellsPosition;

export function createCodedStation(source: RandomSource, taken: number[]): CodedStation {
  return {
    frequency: pickFrequency(source, taken),
    offset: Math.floor(randomBetween(source, 0, config.patrolSeconds)),
    hasKey: false,
    sent: {},
    outbox: [],
    log: [],
  };
}

/** Et skip eller en stasjon sier noe på radioen. Den samme melder ikke det samme igjen med en gang. */
export function say(world: World, kind: ChatterKind, sender: Stranger | Station, from: number | null = null): void {
  const { coded, time } = world;
  const isShip = 'vessel' in sender;
  const speaker = isShip ? sender.id : 'station';
  const key = `${speaker} ${kind}`;
  const last = coded.sent[key];
  if (last && time - last.time < config.repeatSeconds) return;
  const count = (last?.count ?? 0) + 1;
  coded.sent[key] = { count, time };
  const every = TELLS_POSITION[kind];
  const cell = every && count % every === 0 ? cellOf(isShip ? sender.vessel.position : sender.position) : null;
  // Frøet gjør at to spill ikke begynner med den samme koden.
  coded.outbox.push({ time, speaker, kind, number: (world.seed % 60) + count, cell, from });
}

/** Rutinemeldingene, og det som er sagt siden sist. */
export function receiveCoded(world: World, events: WorldEvent[]): void {
  const { coded } = world;
  sayRoutine(world);
  const spoken = coded.outbox;
  coded.outbox = [];
  for (const transmission of spoken) {
    const isFirst = coded.log.length === 0;
    coded.log = [...coded.log, transmission].slice(-CONFIG.radio.logged);
    // Uten nøkkel er det bare den første som er en nyhet.
    if (isFirst || coded.hasKey) events.push({ type: 'intercepted', intercept: decode(coded, transmission) });
  }
}

function sayRoutine(world: World): void {
  const { coded, time } = world;
  const ships = afloat(world);
  const hunters = ships.filter((s) => s.hunt);
  const turn = (time + coded.offset) / (hunters.length > 0 ? config.huntSeconds : config.patrolSeconds);
  if (!Number.isInteger(turn)) return;
  // Den som nettopp har sagt noe, trenger ikke melde seg.
  if (Object.values(coded.sent).some((s) => time - s.time < config.quietSeconds)) return;
  if (hunters.length > 0) {
    // Den som ser spilleren akkurat nå, leter ikke.
    const searching = hunters.filter(
      ({ hunt }) => hunt!.clue !== 'seen' || time - hunt!.time > config.inSightSeconds,
    );
    if (searching.length > 0) say(world, 'search', searching[turn % searching.length]);
    return;
  }
  // Skipene etter tur, og så en av stasjonene.
  const slot = turn % (ships.length + 1);
  if (slot < ships.length) {
    say(world, 'patrol', ships[slot]);
    return;
  }
  const stations = world.stations.filter((s) => s.side === 'enemy');
  if (stations.length > 0) say(world, 'station', stations[Math.floor(turn / (ships.length + 1)) % stations.length]);
}

/** Alt spilleren har fanget opp, nyeste først. Nøkkelen gjelder også de gamle. */
export function interceptLog({ coded }: World): Intercept[] {
  return coded.log.map((transmission) => decode(coded, transmission)).reverse();
}

function decode({ hasKey }: CodedStation, transmission: Transmission): Intercept {
  const { time, speaker, kind, number, cell, from } = transmission;
  return { time, cipher: encode(transmission), message: hasKey ? { speaker, kind, number, cell, from } : null };
}

/** Tre grupper med bokstaver som er like for samme melding, men ikke røper hva den sier. */
function encode({ time, number, kind }: Transmission): string {
  let state = (time * 48271 + number * 69621 + kind.length * 7919 + 11) % 2147483647;
  const letter = () => {
    state = (state * 16807) % 2147483647;
    return String.fromCharCode(65 + (state % 26));
  };
  return Array.from({ length: 3 }, () => Array.from({ length: 4 }, letter).join('')).join(' ');
}
