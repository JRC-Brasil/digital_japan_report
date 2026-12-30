import type { PrismaClient } from '@prisma/client';
import type { DashboardRepository } from '../../application/ports/dashboard.js';
import type { DashboardStats } from '../../domain/dashboard/stats.js';

const NOT_DELETED = { deletedAt: null };

/** Indicadores do dashboard calculados pelo banco. */
export class PrismaDashboardRepository implements DashboardRepository {
  /**
   * @param prisma - Cliente Prisma.
   */
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Lê todos os indicadores.
   *
   * @returns Contagens e máquinas sem criptografia.
   */
  async readStats(): Promise<DashboardStats> {
    const { collaborator, machine, software, report } = this.prisma;
    const [activeCollaborators, totalCollaborators, totalMachines, totalSoftware, pendingReports, totalReports, machines] =
      await Promise.all([
        collaborator.count({ where: { ...NOT_DELETED, status: true, fired: false } }),
        collaborator.count({ where: NOT_DELETED }),
        machine.count({ where: NOT_DELETED }),
        software.count({ where: NOT_DELETED }),
        report.count({ where: { status: 'pending' } }),
        report.count(),
        this.listMachinesWithoutEncryption(),
      ]);
    return {
      activeCollaborators, totalCollaborators, totalMachines, totalSoftware, pendingReports, totalReports,
      machinesWithoutEncryption: machines,
    };
  }

  /**
   * Lista as máquinas sem nenhuma criptografia, ordenadas por modelo.
   *
   * @returns Hostnames, que podem ser vazios.
   */
  private async listMachinesWithoutEncryption(): Promise<string[]> {
    const machines = await this.prisma.machine.findMany({
      where: { ...NOT_DELETED, cryptoDisk: false, cryptoUsb: false, cryptoMemoryCard: false },
      orderBy: { model: 'asc' },
      select: { hostname: true },
    });
    return machines.map(({ hostname }) => hostname);
  }
}
