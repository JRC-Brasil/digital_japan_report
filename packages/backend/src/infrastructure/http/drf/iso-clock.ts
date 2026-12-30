const MICROSECONDS_PER_SECOND = 1_000_000;
const SECONDS_PER_DAY = 86_400;

/** Hora lida de um texto. */
export interface Clock {
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
  readonly microseconds: number;
}

/** Hora com o fuso que a acompanha. */
export interface ZonedClock {
  readonly clock: Clock;
  /** Diferença para UTC em microssegundos; `null` quando o texto não traz fuso. */
  readonly offset: number | null;
}

interface ClockScan extends Clock {
  /** Sobrou texto que não faz parte da hora. */
  readonly hasRest: boolean;
}

/**
 * Lê as partes `HH`, `MM` e `SS`, com ou sem dois-pontos.
 *
 * @param text - Hora sem o fuso.
 * @returns Partes lidas, posição seguinte e se a leitura já terminou; `null` se inválida.
 */
function scanParts(text: string): { parts: number[]; position: number; isDone: boolean } | null {
  const parts: number[] = [];
  const hasSeparator = text[2] === ':';
  let position = 0;
  while (parts.length < 3) {
    const digits = text.slice(position, position + 2);
    if (!/^\d\d$/.test(digits)) return null;
    parts.push(Number(digits));
    const next = text[position + 2];
    position += 3;
    if (position >= text.length) return { parts, position: position - 1, isDone: true };
    if (next === '.' || next === ',') break;
    if (hasSeparator && (next !== ':' || parts.length === 3)) return null;
    if (!hasSeparator) position -= 1;
  }
  return { parts, position, isDone: false };
}

/**
 * Lê uma hora como o `fromisoformat` em C do Python 3.11, que difere da versão
 * documentada: aceita fração depois de qualquer parte.
 *
 * @param text - Hora sem o fuso.
 * @returns Hora, ou `null` quando o formato não é aceito.
 */
function scanClock(text: string): ClockScan | null {
  const scan = scanParts(text);
  if (!scan) return null;
  const [hours = 0, minutes = 0, seconds = 0] = scan.parts;
  const rest = text.slice(scan.position);
  if (scan.isDone) return { hours, minutes, seconds, microseconds: 0, hasRest: rest !== '' };
  const fraction = rest.slice(0, 6);
  if (!/^\d+$/.test(fraction)) return null;
  return { hours, minutes, seconds, microseconds: Number(fraction.padEnd(6, '0')), hasRest: !/^\d+$/.test(rest) };
}

/**
 * Soma as partes de uma hora.
 *
 * @param clock - Hora.
 * @returns Segundos inteiros.
 */
export function toSeconds({ hours, minutes, seconds }: Clock): number {
  return (hours * 60 + minutes) * 60 + seconds;
}

/**
 * Converte um fuso em microssegundos.
 *
 * @param sign - `+` ou `-`.
 * @param clock - Tamanho do fuso.
 * @returns Diferença para UTC, ou `null` a partir de 24 horas.
 */
export function toOffset(sign: string | undefined, clock: Clock): number | null {
  if (toSeconds(clock) >= SECONDS_PER_DAY) return null;
  const size = toSeconds(clock) * MICROSECONDS_PER_SECOND + clock.microseconds;
  return sign === '-' ? -size : size;
}

/**
 * Lê hora e fuso como o `fromisoformat` do Python.
 *
 * Quando há fuso, o que sobra entre a hora e ele é ignorado, como no Python.
 *
 * @param text - Texto depois do separador da data.
 * @returns Hora e fuso, ou `null` quando o formato não é aceito.
 */
export function parseIsoClock(text: string): ZonedClock | null {
  const zoneStart = text.search(/[-+Z]/);
  const clock = scanClock(zoneStart < 0 ? text : text.slice(0, zoneStart));
  if (!clock) return null;
  if (zoneStart < 0) return clock.hasRest ? null : { clock, offset: null };
  const zone = text.slice(zoneStart);
  if (zone.startsWith('Z')) return zone === 'Z' ? { clock, offset: 0 } : null;
  const size = scanClock(zone.slice(1));
  const offset = size && !size.hasRest ? toOffset(zone[0], size) : null;
  return offset === null ? null : { clock, offset };
}
