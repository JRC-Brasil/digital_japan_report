import type { Request } from 'express';
import type { ReportService } from '../../../application/services/report-service.js';
import type { Report, ReportSortField } from '../../../domain/reports/report.js';
import { readOrdering } from '../drf/ordering.js';
import { paginate } from '../drf/pagination.js';
import { presentTimestamp, presentUtcTimestamp } from '../drf/timestamps.js';
import type { Endpoint, Reply } from '../endpoint.js';

/** Campos públicos aceitos em `?ordering=`. */
const SORT_FIELDS: Readonly<Record<string, ReportSortField>> = {
  id: 'id',
  number: 'number',
  name: 'name',
  name_jp: 'nameJp',
  category: 'category',
  last_generated: 'lastGenerated',
  status: 'status',
};

/**
 * Serializa um relatório da lista.
 *
 * @param report - Relatório do domínio.
 * @returns Campos do contrato, na ordem do Django.
 */
function presentReport({ id, number, name, nameJp, category, lastGenerated, status }: Report): object {
  return { id, number, name, name_jp: nameJp, category, last_generated: presentTimestamp(lastGenerated), status };
}

/**
 * Cria as rotas de relatórios.
 *
 * A exportação continua sem implementação, como no Django: `?format=pdf` e
 * `?format=xlsx` são recusados com 404 pela negociação de conteúdo.
 *
 * @param reports - Serviço de relatórios.
 * @returns Rotas em `/api/reports/`.
 */
export function createReportEndpoints(reports: ReportService): Endpoint[] {
  /** Lista os relatórios em páginas. */
  const list = async (request: Request): Promise<Reply> => (
    { status: 200, body: await paginate(request, reports, readOrdering(request, SORT_FIELDS), presentReport) }
  );
  /** Marca um relatório como gerado. */
  const generate = async (request: Request): Promise<Reply> => {
    const { status, lastGenerated } = await reports.generate(String(request.params.number));
    return { status: 200, body: { status, last_generated: presentUtcTimestamp(lastGenerated) } };
  };
  /** Orienta a informar o formato de exportação. */
  const explainExport = async (): Promise<Reply> => (
    { status: 400, body: { detail: 'Use ?format=pdf or ?format=xlsx' } }
  );

  return [
    { path: '/api/reports/', access: 'authenticated', actions: { GET: list } },
    { path: '/api/reports/:number/generate/', access: 'authenticated', actions: { POST: generate } },
    { path: '/api/reports/:number/', access: 'authenticated', actions: { GET: explainExport } },
  ];
}
