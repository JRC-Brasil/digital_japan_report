import { describe, expect, it } from 'vitest';
import { parseIsoDatetime } from '../../../src/infrastructure/http/drf/iso-datetime.js';
import { presentTimestamp } from '../../../src/infrastructure/http/drf/timestamps.js';

/** Resultados medidos no `DateTimeField` do DRF com Python 3.11. */
describe('parseIsoDatetime', () => {
  /** Formatos aceitos, com e sem fuso. */
  it.each([
    ['2024-03-10', '2024-03-10T03:00:00.000000Z'],
    ['20240310T123000Z', '2024-03-10T12:30:00.000000Z'],
    ['2024-W10-7', '2024-03-10T03:00:00.000000Z'],
    ['2024W10', '2024-03-04T03:00:00.000000Z'],
    ['2020-W53', '2020-12-28T03:00:00.000000Z'],
    ['2024-3-1 1:2', '2024-03-01T04:02:00.000000Z'],
    ['2024-03-10x12:30', '2024-03-10T15:30:00.000000Z'],
    ['2024-03-10T12:30:15,5Z', '2024-03-10T12:30:15.500000Z'],
    ['2024-03-10T12:30:15.1234567Z', '2024-03-10T12:30:15.123456Z'],
    ['2024-03-10T12:30 +03', '2024-03-10T09:30:00.000000Z'],
    ['2024-03-10T12.5', '2024-03-10T15:00:00.500000Z'],
    ['2024-03-10T12:30-03:00:30.5', '2024-03-10T15:30:30.500000Z'],
  ])('aceita "%s"', (text, timestamp) => {
    expect(parseIsoDatetime(text)).toEqual({ timestamp });
  });

  /** Formatos e datas recusados. */
  it.each([
    '', '2024', '2024-02-30', '2023-02-29T00:00Z', '0000-01-01', '2021-W53', '2024-W10-8', '9999-W52-6', '2024-03-10T', '2024-03-10T24:00',
    '2024-03-10T12:30z', '2024-03-10T12:30+25:00', '2024-03-10T12:30Z ', '2024-03-10T12:', '10/03/2024',
  ])('recusa "%s"', (text) => {
    expect(parseIsoDatetime(text)).toBe('invalid');
  });

  /** O ano precisa ficar entre 1 e 9999 também em São Paulo. */
  it.each(['0001-01-01T00:00:00Z', '9999-12-31T23:00:00'])('recusa "%s" por estar fora da faixa', (text) => {
    expect(parseIsoDatetime(text)).toBe('overflow');
  });

  /** Sem fuso, segue o horário de verão da época. */
  it.each([
    ['2018-12-01T00:00:00', '2018-12-01T02:00:00.000000Z', '2018-12-01T00:00:00-02:00'],
    ['2018-02-17T23:30:00', '2018-02-18T01:30:00.000000Z', '2018-02-17T23:30:00-02:00'],
    ['2018-11-04T00:30:00', '2018-11-04T03:30:00.000000Z', '2018-11-04T01:30:00-02:00'],
    ['1900-01-01T00:00:00', '1900-01-01T03:06:28.000000Z', '1900-01-01T00:00:00-03:06:28'],
  ])('interpreta "%s" em São Paulo', (text, timestamp, presented) => {
    expect(parseIsoDatetime(text)).toEqual({ timestamp });
    expect(presentTimestamp(timestamp)).toBe(presented);
  });
});
