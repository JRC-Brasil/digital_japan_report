import type { RequestHandler } from 'express';

const ALLOWED_HEADERS = 'accept, authorization, content-type, user-agent, x-csrftoken, x-requested-with';
const ALLOWED_METHODS = 'DELETE, GET, OPTIONS, PATCH, POST, PUT';
const PREFLIGHT_MAX_AGE = '86400';

/**
 * Aplica CORS como o django-cors-headers, respondendo o preflight.
 *
 * Origem recusada recebe a resposta sem os headers de liberação.
 *
 * @param allowedOrigins - Origens de `CORS_ALLOWED_ORIGINS`.
 * @returns Middleware Express.
 */
export function createCors(allowedOrigins: readonly string[]): RequestHandler {
  const origins = new Set(allowedOrigins);
  return (request, response, next) => {
    const { origin } = request.headers;
    response.setHeader('Vary', 'origin');
    if (origin !== undefined && origins.has(origin)) {
      response.setHeader('Access-Control-Allow-Origin', origin);
      if (request.method === 'OPTIONS') {
        response.setHeader('Access-Control-Allow-Headers', ALLOWED_HEADERS);
        response.setHeader('Access-Control-Allow-Methods', ALLOWED_METHODS);
        response.setHeader('Access-Control-Max-Age', PREFLIGHT_MAX_AGE);
      }
    }
    const isPreflight = request.method === 'OPTIONS' && 'access-control-request-method' in request.headers;
    if (!isPreflight) return next();
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end();
  };
}
