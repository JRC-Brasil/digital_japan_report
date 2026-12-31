import type { RequestHandler } from 'express';
import { HttpError } from '../drf/errors.js';

const METHODS_WITH_BODY = new Set(['POST', 'PUT', 'PATCH']);

/**
 * Trata a rota chamada sem a barra final, como o `APPEND_SLASH` do Django.
 *
 * Em desenvolvimento, método com corpo recebe 500 porque o redirecionamento
 * perderia os dados; nos demais casos responde 301.
 *
 * @param debug - Se o backend está em modo de desenvolvimento.
 * @returns Tratador Express.
 */
export function createSlashRedirect(debug: boolean): RequestHandler {
  return (request, response) => {
    response.removeHeader('X-Frame-Options');
    if (debug && METHODS_WITH_BODY.has(request.method)) {
      throw new HttpError(500, { detail: 'A URL precisa terminar com barra (/).' });
    }
    const [path, ...query] = request.originalUrl.split('?');
    response.statusCode = 301;
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.setHeader('Location', [`${path}/`, ...query].join('?'));
    response.end();
  };
}
