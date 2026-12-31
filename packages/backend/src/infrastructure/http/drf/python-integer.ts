const PYTHON_INTEGER = /^[+-]?\d+(?:_\d+)*$/;

/**
 * Converte um texto como o `int()` do Python, que aceita espaços nas pontas,
 * sinal e `_` entre dígitos.
 *
 * @param text - Texto recebido.
 * @returns Número, impreciso acima de 2^53, ou `null` quando não é inteiro.
 */
export function parsePythonInteger(text: string): number | null {
  const trimmed = text.trim();
  return PYTHON_INTEGER.test(trimmed) ? Number(trimmed.replaceAll('_', '')) : null;
}
