/**
 * Instante em UTC com microssegundos, como `2026-12-29T18:06:09.038602Z`.
 *
 * É texto porque o PostgreSQL guarda microssegundos e o `Date` só chega a
 * milissegundos.
 */
export type Timestamp = string;

/**
 * Converte uma data do JavaScript.
 *
 * @param date - Data com precisão de milissegundos.
 * @returns Instante com os microssegundos zerados.
 */
export function toTimestamp(date: Date): Timestamp {
  return date.toISOString().replace('Z', '000Z');
}
