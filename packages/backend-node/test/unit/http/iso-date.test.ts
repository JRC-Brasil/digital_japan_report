import { describe, expect, it } from 'vitest';
import { parseIsoDate } from '../../../src/infrastructure/http/drf/iso-date.js';

/** Datas aceitas e recusadas pelo `DateField` do DRF, medidas no Django. */
describe('parseIsoDate', () => {
  /** Formatos aceitos, todos convertidos para `AAAA-MM-DD`. */
  it.each([
    ['2026-07-23', '2026-07-23'], ['20240310', '2024-03-10'], ['2024-W10', '2024-03-04'], ['2024-W10-7', '2024-03-10'],
    ['2024W107', '2024-03-10'], ['2024-3-1', '2024-03-01'], ['2024-3-1\n', '2024-03-01'], ['0001-01-01', '0001-01-01'],
    ['20240310xy', '2024-03-10'],
  ])('aceita %j', (text, expected) => {
    expect(parseIsoDate(text)).toBe(expected);
  });

  /** Hora, espaço e data inexistente são recusados. */
  it.each(['', '2026-07-23T00:00:00Z', ' 2024-03-10', '2024-03-10 ', '2024-02-30', '0000-01-01', '2021-W53', '10/03/2024'])(
    'recusa %j',
    (text) => { expect(parseIsoDate(text)).toBeNull(); },
  );
});
