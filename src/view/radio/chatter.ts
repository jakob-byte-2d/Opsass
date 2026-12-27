import { columnName, rowName, type Cell } from '../../sim/grid';
import type { ChatterKind, Intercept } from '../../sim/codes';
import { formatCell } from '../format';
import LINES from './lines.json';

type Message = NonNullable<Intercept['message']>;

type Voice = keyof typeof LINES;
/** Stemmene til skipene, i samme rekkefølge som områdene deres: syd, midten og nord. */
const SHIPS: readonly Voice[] = ['goose', 'biscuit', 'thunder'];

function voiceOf({ speaker }: Message): Voice {
  return speaker === 'station' ? 'shack' : SHIPS[speaker];
}

function variants(message: Message): readonly string[] {
  return (LINES[voiceOf(message)] as Partial<Record<ChatterKind, string[]>>)[message.kind]!;
}

/** Ordene i en melding, med ruta først når den er oppgitt. */
export function lineOf(message: Message): string {
  const options = variants(message);
  const line = options[message.number % options.length];
  return message.cell ? `${formatCell(message.cell)}: ${line}` : line;
}

/** Klippene som til sammen er meldingen slik den blir sagt. Navnene er de i `voices.json`. */
export function clipsOf(message: Message): string[] {
  const voice = voiceOf(message);
  const line = `${voice}-${message.kind}${message.number % variants(message).length}`;
  return message.cell ? [line, ...spell(message.cell).map((part) => `${voice}-${part}`)] : [line];
}

/** K14 blir «We are at Kilo one four». */
function spell({ column, row }: Cell): string[] {
  return ['position', columnName(column), ...rowName(row)];
}
