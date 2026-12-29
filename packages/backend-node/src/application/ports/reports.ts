import type { Report, ReportSortField } from '../../domain/reports/report.js';
import type { Listing } from '../listing.js';

/** Acesso aos metadados dos relatórios. */
export interface ReportRepository extends Listing<Report, ReportSortField> {
  /**
   * Marca um relatório como gerado.
   *
   * @returns Relatório atualizado, ou `null` se o número não existir.
   */
  markGenerated(number: string, generatedAt: Date): Promise<Report | null>;
}
