import { AUDIT_FIELDS, type EntityDefinition, type FieldValues } from '../../../domain/core/entity.js';
import { toSnakeCase } from '../../snake-case.js';
import { presentTimestamp } from '../drf/timestamps.js';

/**
 * Cria a serialização de um cadastro, com os campos na ordem do Django.
 *
 * @param definition - Cadastro.
 * @param omitted - Campos que não aparecem na resposta.
 * @returns Função que converte um registro no corpo da resposta.
 */
export function createPresenter(
  { fields }: EntityDefinition,
  omitted: readonly string[] = [],
): (record: FieldValues) => object {
  const own = Object.entries(fields).map(([name, { type }]) => ({ name, isTimestamp: type === 'timestamp' }));
  const columns = [
    { name: 'id', isTimestamp: false }, ...AUDIT_FIELDS.map((name) => ({ name, isTimestamp: true })), ...own,
  ].filter(({ name }) => !omitted.includes(name));
  return (record) => Object.fromEntries(columns.map(({ name, isTimestamp }) => {
    const value = record[name] ?? null;
    return [toSnakeCase(name), isTimestamp ? presentTimestamp(value as string | null) : value];
  }));
}
