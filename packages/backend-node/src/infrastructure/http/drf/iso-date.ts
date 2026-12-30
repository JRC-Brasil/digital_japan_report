import type { CalendarDate } from '../../../domain/shared/calendar-date.js';

const MILLISECONDS_PER_DAY = 86_400_000;
const EXTENDED_LENGTH = 10;
const COMPACT_LENGTH = 8;
const WEEK_DATE = /^(\d{4})(-?)W(\d{2})(?:\2(\d))?$/;
const CALENDAR_DATE = /^(\d{4})(-?)(\d{2})\2(\d{2})$/;
/** Expressão do Django, usada quando o `fromisoformat` do Python recusa o texto. */
const LENIENT_DATE = /^(\d{4})-(\d{1,2})-(\d{1,2})\n?$/;

/**
 * Monta uma data do calendário.
 *
 * @param year - Ano.
 * @param month - Mês, de 1 a 12.
 * @param day - Dia do mês.
 * @returns Meia-noite em milissegundos, ou `null` quando a data não existe.
 */
export function buildDate(year: number, month: number, day: number): number | null {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  const exists = year > 0 && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return exists ? date.getTime() : null;
}

/**
 * Monta uma data a partir da semana ISO.
 *
 * @param year - Ano ISO.
 * @param week - Semana.
 * @param weekday - Dia da semana, de 1 (segunda) a 7.
 * @returns Meia-noite em milissegundos, ou `null` quando a semana não existe.
 */
function buildWeekDate(year: number, week: number, weekday: number): number | null {
  const firstWeek = [year, year + 1].map((value) => {
    const fourth = buildDate(value, 1, 4) ?? NaN;
    return fourth - ((new Date(fourth).getUTCDay() + 6) % 7) * MILLISECONDS_PER_DAY;
  });
  const date = (firstWeek[0] ?? NaN) + ((week - 1) * 7 + weekday - 1) * MILLISECONDS_PER_DAY;
  const isInYear = date < (firstWeek[1] ?? NaN) && new Date(date).getUTCFullYear() <= 9999;
  const exists = week > 0 && weekday > 0 && weekday < 8 && isInYear;
  return exists ? date : null;
}

/**
 * Lê só a data.
 *
 * @param text - Data em calendário ou semana ISO, com ou sem hífens.
 * @returns Meia-noite em milissegundos, ou `null`.
 */
export function parseDate(text: string): number | null {
  const calendar = CALENDAR_DATE.exec(text);
  if (calendar) return buildDate(Number(calendar[1]), Number(calendar[3]), Number(calendar[4]));
  const week = WEEK_DATE.exec(text);
  return week ? buildWeekDate(Number(week[1]), Number(week[3]), Number(week[4] ?? 1)) : null;
}

/**
 * Interpreta uma data como o `DateField` do DRF, que recusa qualquer hora.
 *
 * @param text - Texto recebido.
 * @returns Data, ou `null` quando o formato não é aceito.
 */
export function parseIsoDate(text: string): CalendarDate | null {
  const lenient = LENIENT_DATE.exec(text);
  // Com 10 caracteres, o `fromisoformat` aceita a data compacta e ignora o que sobra.
  const isCompact = text.length === EXTENDED_LENGTH && text[4] !== '-';
  const date = parseDate(isCompact ? text.slice(0, COMPACT_LENGTH) : text)
    ?? (lenient ? buildDate(Number(lenient[1]), Number(lenient[2]), Number(lenient[3])) : null);
  return date === null ? null : new Date(date).toISOString().slice(0, 10);
}
