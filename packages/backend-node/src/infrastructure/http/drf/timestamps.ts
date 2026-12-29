import type { Timestamp } from '../../../domain/shared/timestamp.js';

const MILLISECONDS_PER_MINUTE = 60_000;
const OFFSET_FORMAT = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', timeZoneName: 'longOffset' });

/**
 * Remove a fração de segundo zerada, como o `isoformat` do Python.
 *
 * @param fraction - Fração com o ponto, como `.123456`.
 * @returns Fração, ou vazio quando é zero.
 */
function trimFraction(fraction: string): string {
  return fraction === '.000000' ? '' : fraction;
}

/**
 * Lê o fuso de São Paulo no instante, inclusive em horário de verão antigo.
 *
 * @param date - Instante.
 * @returns Fuso como `-03:00`.
 */
function readOffset(date: Date): string {
  const zone = OFFSET_FORMAT.formatToParts(date).find(({ type }) => type === 'timeZoneName')?.value ?? '';
  return zone.replace('GMT', '');
}

/**
 * Formata um campo de data e hora como os serializers do DRF: no fuso
 * `America/Sao_Paulo`.
 *
 * @param timestamp - Instante em UTC, ou `null`.
 * @returns Texto como `2026-12-29T15:06:09.059297-03:00`, ou `null`.
 */
export function presentTimestamp(timestamp: Timestamp | null): string | null {
  if (timestamp === null) return null;
  const date = new Date(timestamp);
  const offset = readOffset(date);
  const [hours = 0, minutes = 0] = offset.slice(1).split(':').map(Number);
  const sign = offset.startsWith('-') ? -1 : 1;
  const local = new Date(date.getTime() + sign * (hours * 60 + minutes) * MILLISECONDS_PER_MINUTE);
  return local.toISOString().slice(0, 19) + trimFraction(timestamp.slice(19, 26)) + offset;
}

/**
 * Formata uma data que o Django devolve sem serializer: em UTC, com `Z`.
 *
 * @param timestamp - Instante em UTC, ou `null`.
 * @returns Texto como `2026-12-29T18:06:09.059297Z`, ou `null`.
 */
export function presentUtcTimestamp(timestamp: Timestamp | null): string | null {
  if (timestamp === null) return null;
  return `${timestamp.slice(0, 19)}${trimFraction(timestamp.slice(19, 26))}Z`;
}
