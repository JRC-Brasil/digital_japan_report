import type { RequestHandler } from 'express';

/**
 * Envia os headers de segurança que o Django envia em toda resposta.
 *
 * @param _request - Requisição HTTP (não utilizada).
 * @param response - Resposta HTTP.
 * @param next - Próximo middleware.
 */
export const setSecurityHeaders: RequestHandler = (_request, response, next) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'same-origin');
  response.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  next();
};

/**
 * Proíbe exibir a resposta em frame. No Django esse header só entra depois da
 * checagem de Host, então fica em um middleware próprio.
 *
 * @param _request - Requisição HTTP (não utilizada).
 * @param response - Resposta HTTP.
 * @param next - Próximo middleware.
 */
export const denyFraming: RequestHandler = (_request, response, next) => {
  response.setHeader('X-Frame-Options', 'DENY');
  next();
};
