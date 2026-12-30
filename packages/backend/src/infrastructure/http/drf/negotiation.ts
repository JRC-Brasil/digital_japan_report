import type { Request } from 'express';
import { notAcceptable, notFound } from './errors.js';
import { matchesMediaType, parseMediaType } from './media-type.js';

/** Formatos do DRF. `api` é a página HTML navegável, que o Node não gera. */
const RENDERERS = new Map([['json', 'application/json'], ['api', 'text/html']]);

/**
 * Lê o último valor de um parâmetro da query string, como o Django.
 *
 * @param request - Requisição HTTP.
 * @param name - Nome do parâmetro.
 * @returns Valor, ou `null` quando ausente.
 */
export function readQueryParameter(request: Request, name: string): string | null {
  const query = request.originalUrl.split('?').slice(1).join('?');
  return new URLSearchParams(query).getAll(name).at(-1) ?? null;
}

/**
 * Aplica a negociação de conteúdo do DRF, que ocorre antes da autenticação.
 *
 * Quem aceita só HTML passa e recebe JSON, porque a página navegável do DRF
 * está fora do escopo da migração.
 *
 * @param request - Requisição HTTP.
 * @throws HttpError 404 para `?format=` desconhecido e 406 para Accept sem formato compatível.
 */
export function negotiateContent(request: Request): void {
  const format = readQueryParameter(request, 'format');
  const selected = format ? [RENDERERS.get(format)] : [...RENDERERS.values()];
  const available = selected.filter((mediaType) => mediaType !== undefined);
  if (available.length === 0) throw notFound();
  const accepted = (request.headers.accept ?? '*/*').split(',').map(parseMediaType);
  const isAcceptable = available.map(parseMediaType).some(
    (mediaType) => accepted.some((candidate) => matchesMediaType(mediaType, candidate)),
  );
  if (!isAcceptable) throw notAcceptable();
}
