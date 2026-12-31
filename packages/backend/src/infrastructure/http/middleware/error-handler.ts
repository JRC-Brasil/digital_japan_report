import type { ErrorRequestHandler } from 'express';
import type { Logger } from 'pino';
import { AuthenticationError, NotFoundError } from '../../../application/errors.js';
import { HttpError } from '../drf/errors.js';
import { sendJson } from '../send-json.js';

/**
 * Converte um erro no status e no corpo da resposta.
 *
 * @param error - Erro lançado por uma rota ou pelo Express.
 * @returns Erro HTTP; 500 genérico para o que não foi previsto.
 */
function toHttpError(error: unknown): HttpError {
  if (error instanceof HttpError) return error;
  if (error instanceof AuthenticationError) return new HttpError(401, { detail: error.message, ...error.extra });
  if (error instanceof NotFoundError) return new HttpError(404, { detail: error.message });
  const status = error instanceof Error && 'status' in error ? Number(error.status) : 500;
  if (status >= 400 && status < 500) return new HttpError(status, { detail: 'Requisição inválida.' });
  return new HttpError(500, { detail: 'Erro interno do servidor.' });
}

/**
 * Responde erros no envelope do DRF e registra os inesperados, que no Django
 * saem sem o header Allow.
 *
 * @param logger - Logger da aplicação.
 * @returns Tratador de erros do Express.
 */
export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (error: unknown, _request, response, next) => {
    if (response.headersSent) return next(error);
    const { status, body } = toHttpError(error);
    if (status >= 500) {
      logger.error({ err: error }, 'Falha ao atender requisição');
      response.removeHeader('Allow');
    }
    if (status === 401) response.setHeader('WWW-Authenticate', 'Bearer realm="api"');
    sendJson(response, status, body);
  };
}
