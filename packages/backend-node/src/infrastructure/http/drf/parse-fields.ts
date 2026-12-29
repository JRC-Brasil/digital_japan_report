import type { z } from 'zod';
import { validationError } from './errors.js';

/**
 * Nomeia o tipo de um valor JSON como o Python.
 *
 * @param value - Valor recebido.
 * @returns Nome do tipo.
 */
function pythonTypeName(value: unknown): string {
  if (Array.isArray(value)) return 'list';
  if (typeof value === 'string') return 'str';
  if (typeof value === 'boolean') return 'bool';
  return Number.isInteger(value) ? 'int' : 'float';
}

/**
 * Exige que o corpo seja um objeto.
 *
 * @param data - Corpo interpretado.
 * @returns O próprio corpo.
 * @throws HttpError 400 em `non_field_errors` para qualquer outro tipo.
 */
function requireObject(data: unknown): object {
  if (data === null) throw validationError({ non_field_errors: ['No data provided'] });
  if (typeof data === 'object' && !Array.isArray(data)) return data;
  const message = `Dado inválido. Necessário um dicionário mas recebeu ${pythonTypeName(data)}.`;
  throw validationError({ non_field_errors: [message] });
}

/**
 * Agrupa as mensagens por campo, na ordem do esquema.
 *
 * @param issues - Problemas encontrados pelo Zod.
 * @returns Mensagens por campo.
 */
function groupByField(issues: readonly z.core.$ZodIssue[]): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const issue of issues) (errors[String(issue.path[0])] ??= []).push(issue.message);
  return errors;
}

/**
 * Valida o corpo e responde no envelope de erros do DRF.
 *
 * @param schema - Campos aceitos; os demais são ignorados.
 * @param data - Corpo interpretado.
 * @returns Dados validados.
 * @throws HttpError 400 com as mensagens por campo.
 */
export async function parseFields<T>(schema: z.ZodType<T>, data: unknown): Promise<T> {
  const result = await schema.safeParseAsync(requireObject(data));
  if (result.success) return result.data;
  throw validationError(groupByField(result.error.issues));
}
