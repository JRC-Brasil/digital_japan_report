import type { Server } from 'node:http';
import { config as loadEnvFile } from 'dotenv';
import type { Logger } from 'pino';
import { loadConfig } from './config.js';
import { createApp } from './infrastructure/http/app.js';
import { createLogger } from './infrastructure/logging/logger.js';

/**
 * Encerra o servidor quando o processo recebe SIGTERM ou SIGINT.
 *
 * @param server - Servidor HTTP em execução.
 * @param logger - Logger da aplicação.
 */
function closeOnSignal(server: Server, logger: Logger): void {
  /** Para de aceitar conexões e espera as requisições em andamento. */
  const close = (): void => {
    logger.info('Encerrando servidor');
    server.close();
  };
  process.once('SIGTERM', close);
  process.once('SIGINT', close);
}

/** Carrega a configuração, monta a aplicação e abre a porta HTTP. */
function main(): void {
  loadEnvFile({ path: ['.env', '../../.env'], quiet: true });
  const config = loadConfig(process.env);
  const logger = createLogger(config.logLevel);
  const server = createApp().listen(config.port, (error?: Error) => {
    if (error) throw error;
    logger.info({ port: config.port }, 'Servidor iniciado');
  });
  closeOnSignal(server, logger);
}

main();
