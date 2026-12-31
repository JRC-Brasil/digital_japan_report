import { toTimestamp } from '../../domain/shared/timestamp.js';
import type { Link, LinkRepository } from '../ports/entities.js';

/**
 * Cria um vínculo novo para cada par.
 *
 * @param links - Repositório dos vínculos.
 * @param pairs - Pares a vincular.
 */
export async function createLinks(links: LinkRepository, pairs: readonly Link[]): Promise<void> {
  for (const pair of pairs) await links.create(pair, toTimestamp(new Date()));
}

/**
 * Troca todos os vínculos de um registro, reaproveitando os já removidos.
 *
 * Precisa rodar dentro de uma transação, porque remove antes de recriar.
 *
 * @param links - Repositório dos vínculos.
 * @param owner - Lado que mantém os vínculos.
 * @param targets - Outro lado de cada vínculo que deve ficar ativo.
 */
export async function replaceLinks(links: LinkRepository, owner: Link, targets: readonly Link[]): Promise<void> {
  await links.removeAll(owner, toTimestamp(new Date()));
  for (const target of targets) {
    const pair = { ...owner, ...target };
    if (!await links.restore(pair)) await createLinks(links, [pair]);
  }
}
