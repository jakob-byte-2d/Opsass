import { columnName, rowName, type Cell } from '../../sim/grid';
import type { Intercept } from '../../sim/codes';
import { formatCell, formatCourse } from '../format';
import RADIO from './lines.json';

type Message = NonNullable<Intercept['message']>;

type Voice = keyof typeof RADIO.names;

function voiceOf({ speaker }: Message): Voice {
  return speaker === 'station' ? 'station' : (`ship${speaker}` as Voice);
}

/** Hvem som melder, ruta til den som melder når den er oppgitt, og hva som har skjedd. */
export function lineOf(message: Message): string {
  const name = RADIO.names[voiceOf(message)];
  const sender = message.cell ? `${name} at ${formatCell(message.cell)}` : name;
  const from = message.from === null ? '' : ` ${formatCourse(message.from)}.`;
  return `${sender}: ${RADIO.lines[message.kind]}${from}`;
}

/** Klippene som til sammen er meldingen slik den blir sagt. Navnene er de i `voices.json`. */
export function clipsOf(message: Message): string[] {
  const voice = voiceOf(message);
  const digits = message.from === null ? [] : formatCourse(message.from).slice(0, 3);
  const parts = [message.kind, ...digits, ...(message.cell ? spell(message.cell) : [])];
  return parts.map((part) => `${voice}-${part}`);
}

/** K14 blir «Position Kilo one four». */
function spell({ column, row }: Cell): string[] {
  return ['position', columnName(column), ...rowName(row)];
}
