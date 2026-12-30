import type { RequestHandler } from 'express';
import { permissionDenied } from './drf/errors.js';
import { sendJson } from './send-json.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS', 'TRACE']);

/**
 * Responde ao healthcheck público sem acessar o banco.
 *
 * Métodos de escrita recebem 403, como na proteção CSRF do Django.
 *
 * @param request - Requisição HTTP.
 * @param response - Resposta HTTP.
 */
export const respondHealthz: RequestHandler = (request, response) => {
  if (!SAFE_METHODS.has(request.method)) throw permissionDenied();
  sendJson(response, 200, { status: 'ok' });
};
