import type { Server } from 'node:http';
import type { PrismaClient } from '@prisma/client';
import { config as loadEnvFile } from 'dotenv';
import type { Logger } from 'pino';
import { composeApp } from './composition.js';
import { loadConfig } from './config.js';
import { createLogger } from './infrastructure/logging/logger.js';
import { createPrismaClient } from './infrastructure/persistence/prisma-client.js';

/**
 * Encerra o servidor e o banco quando o processo recebe SIGTERM ou SIGINT.
 *
 * @param server - Servidor HTTP em execução.
 * @param prisma - Cliente do banco.
 * @param logger - Logger da aplicação.
 */
function closeOnSignal(server: Server, prisma: PrismaClient, logger: Logger): void {
  /** Espera as requisições em andamento antes de soltar o banco. */
  const close = (): void => {
    logger.info('Encerrando servidor');
    server.close(() => { void prisma.$disconnect(); });
  };
  process.once('SIGTERM', close);
  process.once('SIGINT', close);
}

/** Carrega a configuração, monta a aplicação e abre a porta HTTP. */
function main(): void {
  loadEnvFile({ path: ['.env', '../../.env'], quiet: true });
  const config = loadConfig(process.env);
  const logger = createLogger(config.logLevel);
  const prisma = createPrismaClient(config.database);
  const server = composeApp(config, prisma, logger).listen(config.port, (error?: Error) => {
    if (error) throw error;
    logger.info({ port: config.port }, 'Servidor iniciado');
  });
  closeOnSignal(server, prisma, logger);
}

main();
