import type { Request } from 'express';
import { readQueryParameter } from './negotiation.js';
import { parsePythonInteger } from './python-integer.js';

/** Resultado de um filtro: `undefined` quando ele não restringe a lista. */
export type FilterResult = { readonly value: string | number | boolean | undefined } | { readonly error: string };

const DECIMAL = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
const MAX_NUMBER = 1e50;
/** Valores do `NullBooleanSelect` do Django; `2` e `3` são os do formulário HTML. */
const BOOLEANS: Readonly<Record<string, boolean>> = { true: true, True: true, 2: true, false: false, False: false, 3: false };

/**
 * Lê um filtro booleano. Valor desconhecido é ignorado, como no Django.
 *
 * @param text - Valor da query string.
 * @returns Valor do filtro.
 */
export function parseBooleanFilter(text: string): FilterResult {
  return { value: Object.hasOwn(BOOLEANS, text) ? BOOLEANS[text] : undefined };
}

/**
 * Lê um filtro de texto, comparado por inteiro e sem espaços nas pontas.
 *
 * @param text - Valor da query string.
 * @returns Valor do filtro ou mensagem de erro.
 */
export function parseTextFilter(text: string): FilterResult {
  const value = text.trim();
  if (value.includes('\0')) return { error: 'Caracteres nulos não são permitidos.' };
  return { value: value === '' ? undefined : value };
}

/**
 * Lê um filtro numérico. A parte decimal é cortada na comparação com inteiro.
 *
 * @param text - Valor da query string.
 * @returns Valor do filtro ou mensagem de erro.
 */
export function parseNumberFilter(text: string): FilterResult {
  if (text === '') return { value: undefined };
  const digits = text.trim().replaceAll('_', '');
  if (!DECIMAL.test(digits)) return { error: 'Informe um número.' };
  const number = Number(digits);
  if (number > MAX_NUMBER) return { error: 'Certifique-se que este valor seja menor ou igual a 1e+50.' };
  return { value: Math.trunc(number) };
}

/**
 * Lê um filtro por vínculo, que só aceita registro existente.
 *
 * @param text - Valor da query string.
 * @param exists - Consulta se o id existe e não foi removido.
 * @returns Valor do filtro ou mensagem de erro.
 */
export async function parseReferenceFilter(text: string, exists: (id: number) => Promise<boolean>): Promise<FilterResult> {
  if (text === '') return { value: undefined };
  const id = parsePythonInteger(text);
  if (id !== null && await exists(id)) return { value: id };
  return { error: 'Faça uma escolha válida. Sua escolha não é uma das disponíveis.' };
}

/**
 * Lê os termos de `?search=`, separados por vírgula ou espaço.
 *
 * @param request - Requisição HTTP.
 * @returns Termos, sem caractere nulo.
 */
export function readSearchTerms(request: Request): string[] {
  const text = readQueryParameter(request, 'search') ?? '';
  return text.replaceAll('\0', '').split(/[\s,]+/).filter((term) => term !== '');
}
