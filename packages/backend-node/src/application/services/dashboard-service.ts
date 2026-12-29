import type { DashboardStats } from '../../domain/dashboard/stats.js';
import type { DashboardRepository } from '../ports/dashboard.js';

/** Indicadores agregados do dashboard. */
export class DashboardService {
  /**
   * @param dashboard - Consulta dos indicadores.
   */
  constructor(private readonly dashboard: DashboardRepository) {}

  /**
   * Lê os indicadores atuais.
   *
   * @returns Contagens e máquinas sem criptografia.
   */
  getStats(): Promise<DashboardStats> {
    return this.dashboard.readStats();
  }
}
