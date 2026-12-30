const MILLISECONDS_PER_DAY = 86_400_000;
const OFFSET_FORMAT = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', timeZoneName: 'longOffset' });

/**
 * Lê o fuso de São Paulo no instante, inclusive em horário de verão antigo.
 *
 * @param instant - Milissegundos desde 1970.
 * @returns Fuso como `-03:00`.
 */
export function readOffset(instant: number): string {
  const zone = OFFSET_FORMAT.formatToParts(instant).find(({ type }) => type === 'timeZoneName')?.value ?? '';
  return zone.replace('GMT', '');
}

/**
 * Converte um fuso em milissegundos.
 *
 * @param offset - Fuso como `-03:00` ou, antes de 1914, `-03:06:28`.
 * @returns Diferença para UTC.
 */
export function toMilliseconds(offset: string): number {
  const [hours = 0, minutes = 0, seconds = 0] = offset.slice(1).split(':').map(Number);
  return (offset.startsWith('-') ? -1 : 1) * ((hours * 60 + minutes) * 60 + seconds) * 1000;
}

/**
 * Interpreta um horário de parede em São Paulo.
 *
 * Nas mudanças do horário de verão vale o fuso anterior à mudança, como no
 * Python: é a primeira ocorrência de um horário repetido.
 *
 * @param wallClock - Horário local, em milissegundos como se fosse UTC.
 * @returns Instante em milissegundos desde 1970.
 */
export function fromSaoPaulo(wallClock: number): number {
  const before = toMilliseconds(readOffset(wallClock - MILLISECONDS_PER_DAY));
  const after = toMilliseconds(readOffset(wallClock + MILLISECONDS_PER_DAY));
  const isAfterChange = toMilliseconds(readOffset(wallClock - before)) !== before
    && toMilliseconds(readOffset(wallClock - after)) === after;
  return wallClock - (isAfterChange ? after : before);
}
