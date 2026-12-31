import { PrismaClient } from '@prisma/client';
import { buildDatabaseUrl, type DatabaseConfig } from '../../config.js';

/**
 * Cria o cliente Prisma do banco existente.
 *
 * As mensagens de erro são mínimas para que valores de consulta, como hash
 * de senha e token, não cheguem ao log.
 *
 * @param database - Dados de conexão do PostgreSQL.
 * @returns Cliente ainda não conectado.
 */
export function createPrismaClient(database: DatabaseConfig): PrismaClient {
  return new PrismaClient({ datasourceUrl: buildDatabaseUrl(database), errorFormat: 'minimal' });
}
