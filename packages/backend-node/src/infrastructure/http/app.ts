import express, { type Express, type Request, type Response } from 'express';

/**
 * Responde ao healthcheck público sem acessar o banco.
 *
 * @param _request - Requisição HTTP (não utilizada).
 * @param response - Resposta HTTP.
 */
function respondHealthy(_request: Request, response: Response): void {
  response.json({ status: 'ok' });
}

/**
 * Cria a aplicação Express sem abrir porta, para uso em produção e nos testes.
 *
 * @returns Aplicação com as rotas registradas.
 */
export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.enable('strict routing');
  app.get('/healthz/', respondHealthy);
  return app;
}
