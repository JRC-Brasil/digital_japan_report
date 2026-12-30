import type { Prisma } from '@prisma/client';
import type { Owner, OwnerRepository } from '../../application/ports/entities.js';

/** Colaboradores vinculados às máquinas. */
export class PrismaOwnerRepository implements OwnerRepository {
  /**
   * @param prisma - Cliente ou transação do Prisma.
   */
  constructor(private readonly prisma: Prisma.TransactionClient) {}

  /**
   * Lê o primeiro colaborador vinculado a cada máquina, na ordem do banco, como
   * no Django. O vínculo de um colaborador removido continua valendo.
   *
   * @param machineIds - Ids das máquinas.
   * @returns Colaborador por id de máquina; máquina sem vínculo fica de fora.
   */
  async listByMachine(machineIds: readonly number[]): Promise<ReadonlyMap<number, Owner>> {
    const links = await this.prisma.collaboratorMachine.findMany({
      where: { machineId: { in: machineIds.map(BigInt) }, deletedAt: null },
      select: { machineId: true, collaborator: { select: { id: true, fullName: true } } },
    });
    const owners = new Map<number, Owner>();
    for (const { machineId, collaborator } of links) {
      const machine = Number(machineId);
      if (!owners.has(machine)) owners.set(machine, { id: Number(collaborator.id), name: collaborator.fullName });
    }
    return owners;
  }
}
