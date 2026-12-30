import { z } from 'zod';
import type { FieldErrors } from './errors.js';
import { checkFields, type Checked } from './parse-fields.js';
import { pythonTypeName } from './python-type.js';
import { idField, NOT_NULL } from './typed-fields.js';

/** Erros de um campo de lista: mensagens soltas ou um corpo próprio. */
type ListErrors = readonly string[] | readonly unknown[] | FieldErrors;

/**
 * Cria um campo que só aceita lista e responde com um corpo de erro próprio.
 *
 * @param check - Validação dos itens.
 * @param wrapTypeError - Posição da mensagem de tipo errado no corpo de erro.
 * @returns Esquema Zod do campo.
 */
function listField<T>(
  check: (items: readonly unknown[]) => Promise<{ value: T[] } | { errors: ListErrors }>,
  wrapTypeError: (messages: string[]) => ListErrors,
): z.ZodType<T[]> {
  /** Recusa nulo e o que não é lista antes de olhar os itens. */
  const run = async (value: unknown): Promise<{ value: T[] } | { errors: ListErrors }> => {
    if (value === null) return { errors: [NOT_NULL] };
    if (Array.isArray(value)) return check(value);
    return { errors: wrapTypeError([`Necessário uma lista de itens, mas recebeu tipo "${pythonTypeName(value)}".`]) };
  };
  return z.transform(async (value: unknown, context) => {
    const result = await run(value);
    if ('value' in result) return result.value;
    context.issues.push({ code: 'custom', message: 'Lista inválida.', input: value, params: { errors: result.errors } });
    return z.NEVER;
  }) as unknown as z.ZodType<T[]>;
}

/**
 * Lista de ids com a semântica do `ListField` do DRF: os erros saem por posição.
 *
 * @returns Esquema Zod do campo.
 */
export function idListField(): z.ZodType<number[]> {
  const item = idField();
  return listField(async (items) => {
    const results = await Promise.all(items.map((value) => item.safeParseAsync(value)));
    const errors = results.flatMap(({ error }, index) => error ? [[index, error.issues.map(({ message }) => message)]] : []);
    if (errors.length > 0) return { errors: Object.fromEntries(errors) as FieldErrors };
    return { value: results.flatMap(({ data }) => data === undefined ? [] : [data]) };
  }, (messages) => messages);
}

/**
 * Lista de objetos com a semântica do `ListSerializer` do DRF: os erros saem em
 * uma lista do mesmo tamanho, com `{}` nos itens válidos.
 *
 * @param schema - Esquema de cada objeto.
 * @returns Esquema Zod do campo.
 */
export function objectListField<T>(schema: z.ZodType<T>): z.ZodType<T[]> {
  /** Valida um item; nulo devolve a mensagem sem o envelope de campos. */
  const checkItem = async (value: unknown): Promise<Checked<T> | { errors: string[] }> => (
    value === null ? { errors: [NOT_NULL] } : checkFields(schema, value)
  );
  return listField(async (items) => {
    const results = await Promise.all(items.map(checkItem));
    if (results.some((result) => 'errors' in result)) {
      return { errors: results.map((result) => 'errors' in result ? result.errors : {}) };
    }
    return { value: results.flatMap((result) => 'value' in result ? [result.value] : []) };
  }, (messages) => ({ non_field_errors: messages }));
}
