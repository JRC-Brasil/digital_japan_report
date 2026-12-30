/** Tipo de mídia de um header Accept ou Content-Type. */
export interface MediaType {
  readonly main: string;
  readonly sub: string;
}

/**
 * Lê o tipo de mídia, sem os parâmetros.
 *
 * @param header - Valor como `application/json; charset=utf-8`.
 * @returns Tipo e subtipo em minúsculas.
 */
export function parseMediaType(header: string): MediaType {
  const [fullType = ''] = header.split(';');
  const [main = '', sub = ''] = fullType.trim().toLowerCase().split('/');
  return { main, sub };
}

/**
 * Compara dois tipos de mídia, aceitando `*` em qualquer lado.
 *
 * @param left - Primeiro tipo.
 * @param right - Segundo tipo.
 * @returns `true` quando são compatíveis.
 */
export function matchesMediaType(left: MediaType, right: MediaType): boolean {
  const matches = (one: string, other: string): boolean => one === '*' || other === '*' || one === other;
  return matches(left.main, right.main) && matches(left.sub, right.sub);
}
