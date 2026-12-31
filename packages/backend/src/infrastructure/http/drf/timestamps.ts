import type { Timestamp } from '../../../domain/shared/timestamp.js';
import { readOffset, toMilliseconds } from './sao-paulo.js';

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
 * Formata um campo de data e hora como os serializers do DRF: no fuso
 * `America/Sao_Paulo`.
 *
 * @param timestamp - Instante em UTC, ou `null`.
 * @returns Texto como `2026-12-29T15:06:09.059297-03:00`, ou `null`.
 */
export function presentTimestamp(timestamp: Timestamp | null): string | null {
  if (timestamp === null) return null;
  const instant = Date.parse(timestamp);
  const offset = readOffset(instant);
  const local = new Date(instant + toMilliseconds(offset));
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
