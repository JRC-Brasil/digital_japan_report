import type { Timestamp } from '../../../domain/shared/timestamp.js';
import { parseIsoClock, toOffset, toSeconds, type Clock } from './iso-clock.js';
import { buildDate, parseDate } from './iso-date.js';
import { fromSaoPaulo, readOffset, toMilliseconds } from './sao-paulo.js';

/** Data e hora escritas pelo usuário. */
interface WallClock {
  /** Meia-noite da data, em milissegundos como se fosse UTC. */
  readonly date: number;
  readonly clock: Clock;
  /** Diferença para UTC em microssegundos; `null` quando o texto não traz fuso. */
  readonly offset: number | null;
}

const MIDNIGHT: Clock = { hours: 0, minutes: 0, seconds: 0, microseconds: 0 };
const MICROSECONDS_PER_SECOND = 1_000_000;
/** Expressão do Django, usada quando o `fromisoformat` do Python recusa o texto. */
const LENIENT = /^(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:[.,](\d{1,6})\d{0,6})?)?\s*(?:(Z)|([+-])(\d{2}):?(\d{2})?)?\n?$/;

/**
 * Acha onde termina a data, com as regras do `fromisoformat`.
 *
 * @param text - Data e hora.
 * @returns Posição do separador.
 */
function findSeparator(text: string): number {
  if (/^.{4}-W/s.test(text)) {
    return text[8] === '-' && !/^\d$/.test(text[10] ?? '') ? 10 : 8;
  }
  if (text[4] === '-') return 10;
  if (text[4] !== 'W') return 8;
  const digits = 7 + (/^\d*/.exec(text.slice(7))?.[0].length ?? 0);
  if (digits < 9) return digits;
  return digits % 2 === 0 ? 7 : 8;
}

/**
 * Confere se o horário existe no relógio.
 *
 * @param clock - Hora lida.
 * @returns `true` de 00:00:00 a 23:59:59.
 */
function isClockValid({ hours, minutes, seconds }: Clock): boolean {
  return hours < 24 && minutes < 60 && seconds < 60;
}

/**
 * Interpreta o texto como o `datetime.fromisoformat` do Python 3.11.
 *
 * @param text - Data e hora.
 * @returns Horário, ou `null` quando o formato não é aceito.
 */
function parseIso(text: string): WallClock | null {
  const separator = findSeparator(text);
  const date = parseDate(text.slice(0, separator));
  if (date === null) return null;
  if (text.length === separator) return { date, clock: MIDNIGHT, offset: null };
  const time = parseIsoClock(text.slice(separator + 1));
  return time && isClockValid(time.clock) ? { date, ...time } : null;
}

/**
 * Interpreta o texto com a expressão do Django, que aceita um só dígito em mês,
 * dia e hora.
 *
 * @param text - Data e hora.
 * @returns Horário, ou `null` quando o formato não é aceito.
 */
function parseLenient(text: string): WallClock | null {
  const match = LENIENT.exec(text);
  if (!match) return null;
  const [, year, month, day, hours, minutes, seconds = 0, fraction = '', utc, sign, zoneHours = 0, zoneMinutes = 0] = match;
  const date = buildDate(Number(year), Number(month), Number(day));
  const clock = {
    hours: Number(hours), minutes: Number(minutes), seconds: Number(seconds), microseconds: Number(fraction.padEnd(6, '0')),
  };
  if (date === null || !isClockValid(clock)) return null;
  if (utc === undefined && sign === undefined) return { date, clock, offset: null };
  const offset = toOffset(sign, { ...MIDNIGHT, hours: Number(zoneHours), minutes: Number(zoneMinutes) });
  return offset === null ? null : { date, clock, offset };
}

/**
 * Converte o horário escrito em instante. Sem fuso, vale São Paulo.
 *
 * @param wallClock - Data e hora lidas.
 * @returns Segundos inteiros, em milissegundos desde 1970, e a fração à parte.
 */
function toInstant({ date, clock, offset }: WallClock): { instant: number; microseconds: number } {
  const time = date + toSeconds(clock) * 1000;
  if (offset === null) return { instant: fromSaoPaulo(time), microseconds: clock.microseconds };
  const shift = clock.microseconds - offset;
  const seconds = Math.floor(shift / MICROSECONDS_PER_SECOND);
  return { instant: time + seconds * 1000, microseconds: shift - seconds * MICROSECONDS_PER_SECOND };
}

/**
 * Confere se o instante cabe nos anos 1 a 9999 em UTC e em São Paulo.
 *
 * @param instant - Milissegundos desde 1970.
 * @returns `true` se o Python consegue representá-lo.
 */
function isRepresentable(instant: number): boolean {
  return [instant, instant + toMilliseconds(readOffset(instant))].every((time) => {
    const year = new Date(time).getUTCFullYear();
    return year >= 1 && year <= 9999;
  });
}

/**
 * Interpreta data e hora como o `DateTimeField` do DRF. Sem fuso, vale São Paulo.
 *
 * @param text - Texto recebido.
 * @returns Instante em UTC, `invalid` para formato recusado ou `overflow` fora dos anos 1 a 9999.
 */
export function parseIsoDatetime(text: string): { timestamp: Timestamp } | 'invalid' | 'overflow' {
  const wallClock = parseIso(text) ?? parseLenient(text);
  if (!wallClock) return 'invalid';
  const { instant, microseconds } = toInstant(wallClock);
  if (!isRepresentable(instant)) return 'overflow';
  const fraction = String(microseconds).padStart(6, '0');
  return { timestamp: `${new Date(instant).toISOString().slice(0, 19)}.${fraction}Z` };
}
