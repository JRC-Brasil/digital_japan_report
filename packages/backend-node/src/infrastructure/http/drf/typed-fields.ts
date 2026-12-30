import { z } from 'zod';
import type { FieldValue } from '../../../domain/core/entity.js';
import { parseIsoDate } from './iso-date.js';
import { parseIsoDatetime } from './iso-datetime.js';
import { pythonTypeName } from './python-type.js';
import { parsePythonInteger } from './python-integer.js';

type Parsed<T> = { readonly value: T } | { readonly error: string };

const REQUIRED = 'Este campo é obrigatório.';
export const NOT_NULL = 'Este campo não pode ser nulo.';
const INVALID_INTEGER = 'Um número inteiro válido é exigido.';
const INVALID_DATETIME = 'Formato inválido para data e hora. Use um dos formatos a seguir: '
  + 'YYYY-MM-DDThh:mm[:ss[.uuuuuu]][+HH:MM|-HH:MM|Z].';
const INVALID_DATE = 'Formato inválido para data. Use um dos formatos a seguir: YYYY-MM-DD.';
const MAX_INTEGER = 2_147_483_647;
const MIN_INTEGER = -2_147_483_648;
const MAX_INTEGER_TEXT = 1000;
const TRUE_VALUES: readonly unknown[] = ['t', 'T', 'y', 'Y', 'yes', 'Yes', 'YES', 'true', 'True', 'TRUE', 'on', 'On', 'ON', '1', 1, true];
const FALSE_VALUES: readonly unknown[] = ['f', 'F', 'n', 'N', 'no', 'No', 'NO', 'false', 'False', 'FALSE', 'off', 'Off', 'OFF', '0', 0, false];

/**
 * Cria um campo que recusa falta e nulo antes de converter o valor.
 *
 * @param parse - Conversão do valor recebido.
 * @returns Esquema Zod do campo.
 */
function field<T extends FieldValue>(parse: (value: unknown) => Parsed<T> | Promise<Parsed<T>>): z.ZodType<T> {
  return z.transform(async (value: unknown, context) => {
    const parsed = value === undefined ? { error: REQUIRED } : value === null ? { error: NOT_NULL } : await parse(value);
    if ('value' in parsed) return parsed.value;
    context.issues.push({ code: 'custom', message: parsed.error, input: value });
    return z.NEVER;
  }) as unknown as z.ZodType<T>;
}

/**
 * Campo com a semântica do `BooleanField` do DRF.
 *
 * @returns Esquema Zod do campo.
 */
export function booleanField(): z.ZodType<boolean> {
  return field<boolean>((value) => {
    if (TRUE_VALUES.includes(value)) return { value: true };
    return FALSE_VALUES.includes(value) ? { value: false } : { error: 'Must be a valid boolean.' };
  });
}

/**
 * Converte um valor em inteiro de qualquer tamanho.
 *
 * @param value - Valor recebido, já sem nulo.
 * @returns Inteiro, impreciso acima de 2^53, ou mensagem de erro.
 */
function parseInteger(value: unknown): Parsed<number> {
  if (typeof value !== 'string' && typeof value !== 'number') return { error: INVALID_INTEGER };
  if (typeof value === 'string' && Array.from(value).length > MAX_INTEGER_TEXT) return { error: 'Valor da string é muito grande.' };
  const integer = parsePythonInteger(String(value).replace(/\.0*\s*$/, ''));
  return integer === null ? { error: INVALID_INTEGER } : { value: integer };
}

/**
 * Converte um valor em inteiro de 32 bits.
 *
 * @param value - Valor recebido, já sem nulo.
 * @returns Inteiro ou mensagem de erro.
 */
function parseColumnInteger(value: unknown): Parsed<number> {
  const parsed = parseInteger(value);
  if ('error' in parsed) return parsed;
  if (parsed.value > MAX_INTEGER) return { error: `Certifique-se de que este valor seja inferior ou igual a ${MAX_INTEGER}.` };
  // O erro de grafia existe na tradução do DRF.
  if (parsed.value < MIN_INTEGER) return { error: `Certifque-se de que este valor seja maior ou igual a ${MIN_INTEGER}.` };
  return parsed;
}

/**
 * Campo com a semântica do `IntegerField` do DRF, na faixa do PostgreSQL.
 *
 * @returns Esquema Zod do campo.
 */
export function integerField(): z.ZodType<number> {
  return field(parseColumnInteger);
}

/**
 * Id recebido como inteiro solto, sem limite de tamanho.
 *
 * @param check - Verificação extra: devolve a mensagem de erro, ou `null`.
 * @returns Esquema Zod do campo.
 */
export function idField(check: (id: number) => Promise<string | null> = async () => null): z.ZodType<number> {
  return field<number>(async (value) => {
    const parsed = parseInteger(value);
    const error = 'value' in parsed ? await check(parsed.value) : null;
    return error === null ? parsed : { error };
  });
}

/**
 * Campo com a semântica do `DateField` do DRF, que recusa data com hora.
 *
 * @returns Esquema Zod do campo.
 */
export function dateField(): z.ZodType<string> {
  return field<string>((value) => {
    const date = typeof value === 'string' ? parseIsoDate(value) : null;
    return date === null ? { error: INVALID_DATE } : { value: date };
  });
}

/**
 * Campo com a semântica do `DateTimeField` do DRF.
 *
 * @returns Esquema Zod do campo.
 */
export function timestampField(): z.ZodType<string> {
  return field<string>((value) => {
    const parsed = typeof value === 'string' ? parseIsoDatetime(value) : 'invalid';
    if (parsed === 'invalid') return { error: INVALID_DATETIME };
    return parsed === 'overflow' ? { error: 'Datetime value out of range.' } : { value: parsed.timestamp };
  });
}

/**
 * Campo com a semântica do `PrimaryKeyRelatedField` do DRF.
 *
 * @param exists - Consulta se o id existe e não foi removido.
 * @returns Esquema Zod do campo, que devolve o id.
 */
export function referenceField(exists: (id: number) => Promise<boolean>): z.ZodType<number> {
  return field<number>(async (value) => {
    if (value === '') return { error: NOT_NULL };
    const id = typeof value === 'number' ? Math.trunc(value) : typeof value === 'string' ? parsePythonInteger(value) : null;
    if (id === null) return { error: `Tipo incorreto. Esperado valor pk, recebeu ${pythonTypeName(value)}.` };
    return await exists(id) ? { value: id } : { error: `Pk inválido "${String(value)}" - objeto não existe.` };
  });
}
