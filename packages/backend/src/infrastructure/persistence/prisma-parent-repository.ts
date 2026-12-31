import type { Prisma } from '@prisma/client';
import type { ParentRepository } from '../../application/ports/entities.js';
import type { ParentName } from '../../domain/core/entity.js';

/** Colaboradores e máquinas consultados como destino de vínculo. */
export class PrismaParentRepository implements ParentRepository {
  /**
   * @param prisma - Cliente Prisma.
   */
  constructor(private readonly prisma: Prisma.TransactionClient) {}

  /**
   * Informa se o registro existe e não foi removido.
   *
   * @param parent - Cadastro principal.
   * @param id - Id do registro; valor fora da faixa segura nunca existe.
   * @returns `true` se pode receber vínculo.
   */
  async exists(parent: ParentName, id: number): Promise<boolean> {
    if (!Number.isSafeInteger(id)) return false;
    const where = { id: BigInt(id), deletedAt: null };
    const count = parent === 'collaborator'
      ? await this.prisma.collaborator.count({ where })
      : await this.prisma.machine.count({ where });
    return count > 0;
  }
}
