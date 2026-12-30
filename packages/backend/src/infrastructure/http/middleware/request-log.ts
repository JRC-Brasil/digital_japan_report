import type { RequestHandler } from 'express';
import type { Logger } from 'pino';

/**
 * Registra método, caminho, status e duração de cada requisição.
 *
 * Query string, headers e corpo ficam de fora por poderem ter dados pessoais.
 *
 * @param logger - Logger da aplicação.
 * @returns Middleware Express.
 */
export function createRequestLog(logger: Logger): RequestHandler {
  return (request, response, next) => {
    const startedAt = performance.now();
    const { method, path } = request;
    response.once('finish', () => {
      const durationMs = Math.round(performance.now() - startedAt);
      logger.info({ method, path, status: response.statusCode, durationMs }, 'Requisição atendida');
    });
    next();
  };
}
