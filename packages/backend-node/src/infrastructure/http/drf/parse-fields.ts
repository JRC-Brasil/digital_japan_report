import type { z } from 'zod';
import { validationError, type FieldErrors } from './errors.js';
import { pythonTypeName } from './python-type.js';

/** Dados validados ou mensagens por campo. */
export type Checked<T> = { readonly value: T } | { readonly errors: FieldErrors };

/**
 * Agrupa as mensagens por campo.
 *
 * Um campo aninhado traz o próprio corpo de erro em `params.errors`.
 *
 * @param issues - Problemas encontrados pelo Zod.
 * @returns Mensagens por campo.
 */
function groupByField(issues: readonly z.core.$ZodIssue[]): FieldErrors {
  const errors: Record<string, unknown> = {};
  for (const issue of issues) {
    const name = String(issue.path[0]);
    const nested: unknown = issue.code === 'custom' ? issue.params?.errors : undefined;
    errors[name] = nested ?? [...(errors[name] as string[] | undefined ?? []), issue.message];
  }
  return errors;
}

/**
 * Valida um objeto e devolve os erros no envelope do DRF.
 *
 * @param schema - Campos aceitos; os demais são ignorados.
 * @param data - Valor recebido, exceto nulo.
 * @returns Dados validados ou mensagens por campo.
 */
export async function checkFields<T>(schema: z.ZodType<T>, data: unknown): Promise<Checked<T>> {
  if (typeof data !== 'object' || Array.isArray(data)) {
    const message = `Dado inválido. Necessário um dicionário mas recebeu ${pythonTypeName(data)}.`;
    return { errors: { non_field_errors: [message] } };
  }
  const result = await schema.safeParseAsync(data);
  return result.success ? { value: result.data } : { errors: groupByField(result.error.issues) };
}

/**
 * Valida o corpo e responde no envelope de erros do DRF.
 *
 * @param schema - Campos aceitos; os demais são ignorados.
 * @param data - Corpo interpretado.
 * @returns Dados validados.
 * @throws HttpError 400 com as mensagens por campo, ou em `non_field_errors` se não for um objeto.
 */
export async function parseFields<T>(schema: z.ZodType<T>, data: unknown): Promise<T> {
  if (data === null) throw validationError({ non_field_errors: ['No data provided'] });
  const checked = await checkFields(schema, data);
  if ('value' in checked) return checked.value;
  throw validationError(checked.errors);
}
