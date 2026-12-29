import type { Report, ReportSortField } from '../../domain/reports/report.js';
import { NotFoundError } from '../errors.js';
import type { Listing, Slice } from '../listing.js';
import type { ReportRepository } from '../ports/reports.js';

/** Listagem e geração dos relatórios de compliance. */
export class ReportService implements Listing<Report, ReportSortField> {
  /**
   * @param reports - Repositório de relatórios.
   */
  constructor(private readonly reports: ReportRepository) {}

  /**
   * Conta os relatórios.
   *
   * @returns Total de relatórios.
   */
  count(): Promise<number> {
    return this.reports.count();
  }

  /**
   * Lê um trecho da lista de relatórios.
   *
   * @param slice - Trecho e ordenação.
   * @returns Relatórios do trecho.
   */
  list(slice: Slice<ReportSortField>): Promise<Report[]> {
    return this.reports.list(slice);
  }

  /**
   * Marca um relatório como gerado agora.
   *
   * @param number - Número do relatório, como `08`.
   * @returns Relatório atualizado.
   * @throws NotFoundError quando o número não existe.
   */
  async generate(number: string): Promise<Report> {
    const report = await this.reports.markGenerated(number, new Date());
    if (report) return report;
    throw new NotFoundError(`Relatorio ${number} nao encontrado.`);
  }
}
