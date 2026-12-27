import { columnName, rowName, type Cell } from '../../sim/grid';
import type { ChatterKind, Intercept } from '../../sim/codes';
import { formatCell } from '../format';
import LINES from './lines.json';

type Message = NonNullable<Intercept['message']>;

const FROM_STATION: readonly ChatterKind[] = ['station', 'tracked'];

function variant({ kind, number }: Message): number {
  return number % LINES[kind].length;
}

/** Ordene i en melding, med ruta først når den er oppgitt. */
export function lineOf(message: Message): string {
  const line = LINES[message.kind][variant(message)];
  return message.cell ? `${formatCell(message.cell)}: ${line}` : line;
}

/** Klippene som til sammen er meldingen slik den blir sagt. Navnene er de i `voices.json`. */
export function clipsOf(message: Message): string[] {
  const speaker = FROM_STATION.includes(message.kind) ? 'station' : 'vessel';
  const line = `${message.kind}${variant(message)}`;
  return message.cell ? [line, ...spell(message.cell).map((part) => `${speaker}-${part}`)] : [line];
}

/** K14 blir «We are at Kilo one four». */
function spell({ column, row }: Cell): string[] {
  return ['position', columnName(column), ...rowName(row)];
}
