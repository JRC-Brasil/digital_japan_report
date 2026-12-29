import type { Request } from 'express';
import { describe, expect, it } from 'vitest';
import type { Listing } from '../../../src/application/listing.js';
import { paginate, type PageBody } from '../../../src/infrastructure/http/drf/pagination.js';

const ORIGIN = 'http://Api.Test:8000/api/reports/';

/** Lista de 49 números, a mesma quantidade usada na medição do Django. */
const LISTING: Listing<number, 'id'> = {
  /** Total fixo. */
  count: async () => 49,
  /** Números do trecho pedido. */
  list: async ({ offset, limit }) => Array.from({ length: 49 }, (_, index) => index).slice(offset, offset + limit),
};

/**
 * Pagina a lista com uma query string.
 *
 * @param query - Query com `?`, ou vazio.
 * @param headers - Headers além do Host.
 * @returns Envelope paginado.
 */
function readPage(query: string, headers: Record<string, string> = {}): Promise<PageBody> {
  const request = { originalUrl: `/api/reports/${query}`, headers: { host: 'Api.Test:8000', ...headers } };
  return paginate(request as unknown as Request, LISTING, [], (item) => item);
}

/** Links esperados medidos no Django com 49 registros. */
describe('paginate', () => {
  /** A query dos links sai ordenada e codificada como no Python. */
  it.each([
    ['', `${ORIGIN}?page=2`, null, 20],
    ['?page=2', `${ORIGIN}?page=3`, ORIGIN, 20],
    ['?page=last', null, `${ORIGIN}?page=2`, 9],
    ['?page=3&z=1&a=b%20c*~&a=%C3%A9&ordering=-number&k', null, `${ORIGIN}?a=b+c%2A~&a=%C3%A9&k=&ordering=-number&page=2&z=1`, 9],
    ['?page=2&page=1&format=json', `${ORIGIN}?format=json&page=2`, null, 20],
    ['?x=%FF&y=a/b:c@d', `${ORIGIN}?page=2&x=%EF%BF%BD&y=a%2Fb%3Ac%40d`, null, 20],
  ])('monta os links de "%s"', async (query, next, previous, size) => {
    const page = await readPage(query);
    expect({ next: page.next, previous: page.previous, size: page.results.length }).toEqual({ next, previous, size });
    expect(page.count).toBe(49);
  });

  /** Atrás do proxy, os links usam HTTPS. */
  it.each(['https', 'https, http'])('respeita X-Forwarded-Proto "%s"', async (proto) => {
    expect((await readPage('?page=2', { 'x-forwarded-proto': proto })).previous).toBe('https://Api.Test:8000/api/reports/');
  });

  /** Lista vazia ainda tem uma primeira página. */
  it('aceita lista vazia', async () => {
    const request = { originalUrl: '/x/', headers: { host: 'a' } } as unknown as Request;
    const empty: Listing<number, 'id'> = { count: async () => 0, list: async () => [] };
    expect(await paginate(request, empty, [], String)).toEqual({ count: 0, next: null, previous: null, results: [] });
  });
});
