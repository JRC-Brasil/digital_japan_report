import type { Prisma } from '@prisma/client';
import type { Link, LinkRepository } from '../../application/ports/entities.js';
import type { Timestamp } from '../../domain/shared/timestamp.js';

/** Tabelas de vínculo N:N. */
export type LinkModel = 'collaboratorMachine' | 'collaboratorSoftware';

/** Operações do Prisma usadas aqui, iguais nos dois modelos. */
interface LinkDelegate {
  findFirst(args: { where: object; orderBy: object }): Promise<{ id: bigint } | null>;
  create(args: { data: object }): Promise<unknown>;
  updateMany(args: { where: object; data: object }): Promise<unknown>;
}

/**
 * Converte um par nas colunas dos ids.
 *
 * @param link - Id de cada lado informado.
 * @returns Colunas no nome do Prisma.
 */
function toColumns(link: Link): Record<string, bigint> {
  return Object.fromEntries(Object.entries(link).map(([side, id]) => [`${side}Id`, BigInt(id)]));
}

/** Uma tabela de vínculos N:N, com soft delete. */
export class PrismaLinkRepository implements LinkRepository {
  private readonly model: LinkDelegate;

  /**
   * @param prisma - Cliente ou transação do Prisma.
   * @param name - Tabela de vínculo.
   */
  constructor(prisma: Prisma.TransactionClient, name: LinkModel) {
    // Cada modelo do Prisma tem tipos próprios, sem um tipo comum que os una.
    this.model = prisma[name] as unknown as LinkDelegate;
  }

  /**
   * Remove por soft delete os vínculos ativos de um lado, sem mudar `updatedAt`.
   *
   * @param owner - Lado que perde os vínculos.
   * @param now - Instante da remoção.
   */
  async removeAll(owner: Link, now: Timestamp): Promise<void> {
    await this.model.updateMany({ where: { ...toColumns(owner), deletedAt: null }, data: { deletedAt: now } });
  }

  /**
   * Reativa o vínculo removido mais antigo do par, sem mudar `updatedAt`.
   *
   * @param link - Par procurado.
   * @returns `false` quando o par não tem vínculo removido.
   */
  async restore(link: Link): Promise<boolean> {
    const where = { ...toColumns(link), deletedAt: { not: null } };
    const removed = await this.model.findFirst({ where, orderBy: { id: 'asc' } });
    if (!removed) return false;
    await this.model.updateMany({ where: { id: removed.id }, data: { deletedAt: null } });
    return true;
  }

  /**
   * Cria um vínculo ativo.
   *
   * @param link - Par a vincular.
   * @param now - Instante da criação.
   */
  async create(link: Link, now: Timestamp): Promise<void> {
    await this.model.create({ data: { ...toColumns(link), createdAt: now, updatedAt: now } });
  }
}
