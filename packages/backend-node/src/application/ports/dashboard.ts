import type { DashboardStats } from '../../domain/dashboard/stats.js';

/** Consulta dos indicadores do dashboard. */
export interface DashboardRepository {
  readStats(): Promise<DashboardStats>;
}
