import type { DashboardService } from '../../../application/services/dashboard-service.js';
import type { Endpoint, Reply } from '../endpoint.js';

/**
 * Cria a rota de indicadores do dashboard.
 *
 * @param dashboard - Serviço do dashboard.
 * @returns Rota `/api/dashboard/stats/`.
 */
export function createDashboardEndpoints(dashboard: DashboardService): Endpoint[] {
  /** Devolve os indicadores atuais. */
  const readStats = async (): Promise<Reply> => {
    const stats = await dashboard.getStats();
    const body = {
      active_collaborators: stats.activeCollaborators,
      total_collaborators: stats.totalCollaborators,
      total_machines: stats.totalMachines,
      total_software: stats.totalSoftware,
      pending_reports: stats.pendingReports,
      total_reports: stats.totalReports,
      machines_without_encryption: stats.machinesWithoutEncryption,
    };
    return { status: 200, body };
  };
  return [{ path: '/api/dashboard/stats/', access: 'authenticated', actions: { GET: readStats } }];
}
