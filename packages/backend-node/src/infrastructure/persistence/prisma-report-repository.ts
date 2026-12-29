import { Prisma, type PrismaClient, type Report as ReportRow } from '@prisma/client';
import type { Slice } from '../../application/listing.js';
import type { ReportRepository } from '../../application/ports/reports.js';
import type { Report, ReportSortField } from '../../domain/reports/report.js';
import { toTimestamp, type Timestamp } from '../../domain/shared/timestamp.js';

/** Código do Prisma para atualização de linha inexistente. */
const ROW_NOT_FOUND = 'P2025';

/**
 * Converte a linha de `reports_report` no relatório do domínio.
 *
 * @param row - Linha lida pelo Prisma.
 * @param lastGenerated - Data da última geração, com a precisão disponível.
 * @returns Relatório do domínio.
 */
function toReport(row: ReportRow, lastGenerated: Timestamp | null): Report {
  const { number, name, nameJp, category, status } = row;
  return { id: Number(row.id), number, name, nameJp, category, status, lastGenerated };
}

/** Relatórios na tabela `reports_report`, que não tem soft delete. */
export class PrismaReportRepository implements ReportRepository {
  /**
   * @param prisma - Cliente Prisma.
   */
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Conta os relatórios.
   *
   * @returns Total de relatórios.
   */
  count(): Promise<number> {
    return this.prisma.report.count();
  }

  /**
   * Lê um trecho da lista, por número quando não há ordenação.
   *
   * @param slice - Trecho e ordenação.
   * @returns Relatórios do trecho.
   */
  async list({ offset, limit, sort }: Slice<ReportSortField>): Promise<Report[]> {
    const orderBy = sort.map(({ field, direction }) => ({ [field]: direction }));
    const rows = await this.prisma.report.findMany({
      orderBy: orderBy.length > 0 ? orderBy : { number: 'asc' }, skip: offset, take: limit,
    });
    const generatedAt = await this.readLastGenerated(rows.map(({ id }) => id));
    return rows.map((row) => toReport(row, generatedAt.get(row.id) ?? null));
  }

  /**
   * Marca um relatório como gerado.
   *
   * @param number - Número do relatório.
   * @param generatedAt - Momento da geração.
   * @returns Relatório atualizado, ou `null` se o número não existir.
   */
  async markGenerated(number: string, generatedAt: Date): Promise<Report | null> {
    try {
      const data = { status: 'generated', lastGenerated: generatedAt };
      return toReport(await this.prisma.report.update({ where: { number }, data }), toTimestamp(generatedAt));
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === ROW_NOT_FOUND) return null;
      throw error;
    }
  }

  /**
   * Lê `last_generated` com microssegundos, que o Prisma cortaria.
   *
   * @param ids - Ids dos relatórios.
   * @returns Datas por id, sem os relatórios nunca gerados.
   */
  private async readLastGenerated(ids: readonly bigint[]): Promise<Map<bigint, Timestamp>> {
    const rows = await this.prisma.$queryRaw<{ id: bigint; value: Timestamp }[]>`
      SELECT id, to_char(last_generated AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS value
      FROM reports_report WHERE id = ANY(${ids}) AND last_generated IS NOT NULL`;
    return new Map(rows.map(({ id, value }) => [id, value]));
  }
}
