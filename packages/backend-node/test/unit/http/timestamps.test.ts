import { describe, expect, it } from 'vitest';
import { toTimestamp } from '../../../src/domain/shared/timestamp.js';
import { presentTimestamp, presentUtcTimestamp } from '../../../src/infrastructure/http/drf/timestamps.js';

/** Valores esperados medidos no Django com os mesmos instantes. */
describe('datas no formato do DRF', () => {
  /** Inclui os dois lados do início do horário de verão de 2018. */
  it.each([
    ['2026-12-29T18:06:09.059297Z', '2026-12-29T15:06:09.059297-03:00'],
    ['2026-01-01T00:00:00.000000Z', '2025-12-31T21:00:00-03:00'],
    ['2018-12-01T02:03:04.000005Z', '2018-12-01T00:03:04.000005-02:00'],
    ['2018-11-04T02:59:59.123000Z', '2018-11-03T23:59:59.123000-03:00'],
    ['2018-11-04T03:00:00.000000Z', '2018-11-04T01:00:00-02:00'],
  ])('converte %s para São Paulo', (timestamp, expected) => {
    expect(presentTimestamp(timestamp)).toBe(expected);
  });

  /** Resposta sem serializer sai em UTC. */
  it('mantém UTC com Z', () => {
    expect(presentUtcTimestamp('2026-12-29T18:06:09.038602Z')).toBe('2026-12-29T18:06:09.038602Z');
    expect(presentUtcTimestamp('2026-01-01T00:00:00.000000Z')).toBe('2026-01-01T00:00:00Z');
  });

  /** Campo vazio continua nulo; data do JavaScript ganha os microssegundos. */
  it('aceita nulo e datas em milissegundos', () => {
    expect([presentTimestamp(null), presentUtcTimestamp(null)]).toEqual([null, null]);
    expect(toTimestamp(new Date('2026-01-01T00:00:00.123Z'))).toBe('2026-01-01T00:00:00.123000Z');
  });
});
