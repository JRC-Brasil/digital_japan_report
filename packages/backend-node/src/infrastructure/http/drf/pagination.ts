import type { Request } from 'express';
import type { Listing, Sort } from '../../../application/listing.js';
import { HttpError } from './errors.js';
import { readQueryParameter } from './negotiation.js';

const PAGE_SIZE = 20;
/** Inteiro aceito pelo `int()` do Python, já sem espaços nas pontas. */
const PYTHON_INTEGER = /^[+-]?\d+(?:_\d+)*$/;

/** Envelope paginado do DRF. */
export interface PageBody {
  readonly count: number;
  readonly next: string | null;
  readonly previous: string | null;
  readonly results: readonly unknown[];
}

/**
 * Resolve `?page=` para um número de página existente.
 *
 * @param value - Valor recebido; `null` pede a primeira página.
 * @param lastPage - Última página.
 * @returns Número da página.
 * @throws HttpError 404 quando a página não existe.
 */
function resolvePage(value: string | null, lastPage: number): number {
  if (value === null) return 1;
  if (value === 'last') return lastPage;
  const text = value.trim();
  const page = PYTHON_INTEGER.test(text) ? Number(text.replaceAll('_', '')) : 0;
  if (page >= 1 && page <= lastPage) return page;
  throw new HttpError(404, { detail: 'Página inválida.' });
}

/**
 * Monta o endereço absoluto de outra página, com a query ordenada como no DRF.
 *
 * @param request - Requisição HTTP.
 * @param page - Página de destino; a primeira sai sem o parâmetro.
 * @returns Endereço da página.
 */
function buildPageUrl(request: Request, page: number): string {
  const [path = '', ...rest] = request.originalUrl.split('?');
  const query = new URLSearchParams(rest.join('?'));
  query.delete('page');
  if (page > 1) query.set('page', String(page));
  query.sort();
  const text = query.toString().replaceAll('*', '%2A').replaceAll('%7E', '~');
  const forwarded = String(request.headers['x-forwarded-proto'] ?? '').split(',')[0]?.trim();
  const origin = `${forwarded === 'https' ? 'https' : 'http'}://${request.headers.host}`;
  return origin + path + (text === '' ? '' : `?${text}`);
}

/**
 * Lê uma página de 20 itens no envelope do DRF.
 *
 * @param request - Requisição HTTP.
 * @param listing - Lista a paginar.
 * @param sort - Ordenação pedida.
 * @param present - Serialização de um item.
 * @returns Envelope com total, links e itens.
 * @throws HttpError 404 quando a página não existe.
 */
export async function paginate<Item, Field extends string>(
  request: Request,
  listing: Listing<Item, Field>,
  sort: readonly Sort<Field>[],
  present: (item: Item) => unknown,
): Promise<PageBody> {
  const count = await listing.count();
  const lastPage = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const page = resolvePage(readQueryParameter(request, 'page'), lastPage);
  const items = await listing.list({ offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE, sort });
  return {
    count,
    next: page < lastPage ? buildPageUrl(request, page + 1) : null,
    previous: page > 1 ? buildPageUrl(request, page - 1) : null,
    results: items.map(present),
  };
}
