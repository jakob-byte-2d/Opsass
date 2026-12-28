import { columnName, rowName, type Cell } from '../../sim/grid';
import type { Intercept } from '../../sim/codes';
import { formatCell } from '../format';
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
  return `${sender}: ${RADIO.lines[message.kind]}`;
}

/** Klippene som til sammen er meldingen slik den blir sagt. Navnene er de i `voices.json`. */
export function clipsOf(message: Message): string[] {
  const voice = voiceOf(message);
  const line = `${voice}-${message.kind}`;
  return message.cell ? [line, ...spell(message.cell).map((part) => `${voice}-${part}`)] : [line];
}

/** K14 blir «Position Kilo one four». */
function spell({ column, row }: Cell): string[] {
  return ['position', columnName(column), ...rowName(row)];
}
