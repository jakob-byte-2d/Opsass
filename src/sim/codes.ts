import { CONFIG } from './config';
import type { Point } from './geometry';
import { cellOf, type Cell } from './grid';
import { isTunedTo, pickFrequency } from './radio';
import { randomBetween, type RandomSource } from './random';
import type { World, WorldEvent } from './world';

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
  /** Skipet skyter, og ser hvordan det gikk. */
  | 'missile'
  | 'salvo'
  | 'hit'
  | 'missed'
  /** Skipet oppdager et missil eller en drone fra spilleren. */
  | 'seeker'
  | 'drone';

/** En melding som er sendt. Nummeret velger mellom formuleringene. */
interface Transmission {
  time: number;
  kind: ChatterKind;
  number: number;
  /** Ruta senderen er i, når den sier det. */
  cell: Cell | null;
}

/** Radioen til fienden, som skipet og stasjonene deler. */
export interface CodedStation {
  /** I kHz. */
  frequency: number;
  /** Når i syklusen rutinemeldingene kommer. */
  offset: number;
  /** Om spilleren har nøkkelen, som følger med det første depotet på reisen. */
  hasKey: boolean;
  /** Hvor mange meldinger av hvert slag som er sendt, og når den siste gikk. */
  sent: Partial<Record<ChatterKind, { count: number; time: number }>>;
  /** Sagt dette sekundet, men ikke mottatt ennå. */
  outbox: Transmission[];
  /** Meldingene spilleren har fanget opp, eldste først. */
  log: Transmission[];
}

/** Det spilleren vet om en melding. Uten nøkkelen er det bare koden. */
export interface Intercept {
  time: number;
  cipher: string;
  message: { kind: ChatterKind; number: number; cell: Cell | null } | null;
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

/** Fienden sier noe på radioen. Det samme sies ikke igjen før det har gått en stund. */
export function say(world: World, kind: ChatterKind, from: Point): void {
  const { coded, time } = world;
  const last = coded.sent[kind];
  if (last && time - last.time < config.repeatSeconds) return;
  const count = (last?.count ?? 0) + 1;
  coded.sent[kind] = { count, time };
  const every = TELLS_POSITION[kind];
  const cell = every && count % every === 0 ? cellOf(from) : null;
  // Frøet gjør at to spill ikke begynner med de samme ordene.
  coded.outbox.push({ time, kind, number: (world.seed % 60) + count, cell });
}

/** Rutinemeldingene, og det som er sagt siden sist. Lytter spilleren et annet sted, går det tapt. */
export function receiveCoded(world: World, events: WorldEvent[]): void {
  const { coded } = world;
  sayRoutine(world);
  const spoken = coded.outbox;
  coded.outbox = [];
  if (!isTunedTo(world, coded.frequency)) return;
  for (const transmission of spoken) {
    const isFirst = coded.log.length === 0;
    coded.log = [...coded.log, transmission].slice(-CONFIG.radio.loggedSightings);
    // Uten nøkkel er det bare den første som er en nyhet.
    if (isFirst || coded.hasKey) events.push({ type: 'intercepted', intercept: decode(coded, transmission) });
  }
}

function sayRoutine(world: World): void {
  const { coded, stranger, time } = world;
  const every = stranger.hunt ? config.huntSeconds : config.patrolSeconds;
  if ((time + coded.offset) % every !== 0) return;
  // Den som nettopp har sagt noe, trenger ikke melde seg.
  if (Object.values(coded.sent).some((s) => time - s.time < config.quietSeconds)) return;
  const turn = (time + coded.offset) / every;
  const stations = world.stations.filter((s) => s.side === 'enemy');
  if (stations.length > 0 && !stranger.hunt && (stranger.destroyed || turn % config.stationTurn === 0)) {
    say(world, 'station', stations[Math.floor(turn / config.stationTurn) % stations.length].position);
  } else if (!stranger.destroyed) {
    say(world, stranger.hunt ? 'search' : 'patrol', stranger.vessel.position);
  }
}

/** Alt spilleren har fanget opp, nyeste først. Nøkkelen gjelder også de gamle. */
export function interceptLog({ coded }: World): Intercept[] {
  return coded.log.map((transmission) => decode(coded, transmission)).reverse();
}

function decode({ hasKey }: CodedStation, transmission: Transmission): Intercept {
  const { time, kind, number, cell } = transmission;
  return { time, cipher: encode(transmission), message: hasKey ? { kind, number, cell } : null };
}

/** Tre grupper med bokstaver som er like for samme melding, men ikke røper hva den sier. */
function encode({ time, number }: Transmission): string {
  let state = (time * 48271 + number * 69621 + 11) % 2147483647;
  const letter = () => {
    state = (state * 16807) % 2147483647;
    return String.fromCharCode(65 + (state % 26));
  };
  return Array.from({ length: 3 }, () => Array.from({ length: 4 }, letter).join('')).join(' ');
}
