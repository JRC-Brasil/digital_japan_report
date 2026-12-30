import { Prisma, type PrismaClient } from '@prisma/client';
import type { Timestamp } from '../../domain/shared/timestamp.js';
import { toSnakeCase } from '../snake-case.js';

/** Instantes de uma linha por nome de campo. */
export type RowTimestamps = Readonly<Record<string, Timestamp | null>>;

/**
 * Lê instantes com microssegundos, que o Prisma cortaria em milissegundos.
 *
 * `table` e `fields` entram no SQL como identificadores, então precisam vir do
 * código, nunca da requisição.
 *
 * @param prisma - Cliente Prisma.
 * @param table - Tabela.
 * @param fields - Campos de data e hora.
 * @param ids - Ids das linhas.
 * @returns Instantes por id.
 */
export async function readTimestamps(
  prisma: PrismaClient,
  table: string,
  fields: readonly string[],
  ids: readonly bigint[],
): Promise<Map<bigint, RowTimestamps>> {
  const columns = fields.map((field) => Prisma.raw(
    `to_char("${toSnakeCase(field)}" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "${field}"`,
  ));
  const rows = await prisma.$queryRaw<({ id: bigint } & RowTimestamps)[]>`
    SELECT id, ${Prisma.join(columns)} FROM ${Prisma.raw(`"${table}"`)} WHERE id = ANY(${ids})`;
  return new Map(rows.map(({ id, ...timestamps }) => [id, timestamps as RowTimestamps]));
}
