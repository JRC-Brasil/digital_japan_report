/**
 * Nomeia o tipo de um valor JSON como o Python.
 *
 * @param value - Valor recebido.
 * @returns Nome do tipo.
 */
export function pythonTypeName(value: unknown): string {
  if (Array.isArray(value)) return 'list';
  if (typeof value === 'object') return value === null ? 'NoneType' : 'dict';
  if (typeof value === 'string') return 'str';
  if (typeof value === 'boolean') return 'bool';
  return Number.isInteger(value) ? 'int' : 'float';
}
