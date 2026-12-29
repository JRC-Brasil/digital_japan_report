/** Indicadores do dashboard. Registros com soft delete não são contados. */
export interface DashboardStats {
  /** Colaboradores com status ativo e não desligados. */
  readonly activeCollaborators: number;
  readonly totalCollaborators: number;
  readonly totalMachines: number;
  readonly totalSoftware: number;
  readonly pendingReports: number;
  readonly totalReports: number;
  /** Hostnames das máquinas sem nenhuma criptografia ativa. */
  readonly machinesWithoutEncryption: readonly string[];
}
