import type { Request } from 'express';
import type { Sort } from '../../../application/listing.js';
import { readQueryParameter } from './negotiation.js';

/**
 * Lê `?ordering=` como o `OrderingFilter` do DRF, ignorando campo desconhecido.
 *
 * @param request - Requisição HTTP.
 * @param fields - Nome público de cada campo e o campo do domínio.
 * @returns Critérios na ordem pedida; vazio mantém a ordem padrão.
 */
export function readOrdering<Field extends string>(
  request: Request,
  fields: Readonly<Record<string, Field>>,
): Sort<Field>[] {
  const terms = (readQueryParameter(request, 'ordering') ?? '').split(',').map((term) => term.trim());
  return terms.flatMap((term) => {
    const name = term.replace(/^-/, '');
    const field = Object.hasOwn(fields, name) ? fields[name] : undefined;
    return field === undefined ? [] : [{ field, direction: term.startsWith('-') ? 'desc' : 'asc' }];
  });
}
