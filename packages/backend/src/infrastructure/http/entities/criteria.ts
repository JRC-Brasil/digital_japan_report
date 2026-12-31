import type { Request } from 'express';
import type { Criteria } from '../../../application/ports/entities.js';
import type { ResourceService } from '../../../application/services/entity-service.js';
import type { FieldValue } from '../../../domain/core/entity.js';
import { toSnakeCase } from '../../snake-case.js';
import { validationError } from '../drf/errors.js';
import {
  parseBooleanFilter, parseNumberFilter, parseReferenceFilter, parseTextFilter, readSearchTerms, type FilterResult,
} from '../drf/filters.js';
import { readQueryParameter } from '../drf/negotiation.js';

/** Parte do serviço usada para interpretar a query string. */
type QueryableService = Pick<ResourceService<unknown, unknown>, 'definition' | 'hasParent'>;

/**
 * Lê um filtro conforme o tipo do campo.
 *
 * @param service - Serviço do cadastro.
 * @param name - Nome do campo.
 * @param text - Valor da query string.
 * @returns Valor do filtro ou mensagem de erro.
 * @throws Error quando o cadastro declara filtro em campo sem suporte.
 */
async function parseFilter(service: QueryableService, name: string, text: string): Promise<FilterResult> {
  const field = service.definition.fields[name];
  if (field?.type === 'text') return parseTextFilter(text);
  if (field?.type === 'boolean') return parseBooleanFilter(text);
  if (field?.type === 'integer') return parseNumberFilter(text);
  if (field?.type === 'reference') return parseReferenceFilter(text, (id) => service.hasParent(field.to, id));
  throw new Error(`Filtro "${name}" tem tipo "${field?.type}"; esperado text, boolean, integer ou reference.`);
}

/**
 * Lê filtros e busca da query string, que valem para a lista e para o detalhe.
 *
 * @param request - Requisição HTTP.
 * @param service - Serviço do cadastro.
 * @returns Condições dos registros.
 * @throws HttpError 400 com as mensagens por filtro.
 */
export async function readCriteria(request: Request, service: QueryableService): Promise<Criteria> {
  const equals: Record<string, FieldValue> = {};
  const errors: Record<string, string[]> = {};
  for (const name of service.definition.filters) {
    const parameter = toSnakeCase(name);
    const result = await parseFilter(service, name, readQueryParameter(request, parameter) ?? '');
    if ('error' in result) errors[parameter] = [result.error];
    else if (result.value !== undefined) equals[name] = result.value;
  }
  if (Object.keys(errors).length > 0) throw validationError(errors);
  return { equals, search: readSearchTerms(request) };
}
