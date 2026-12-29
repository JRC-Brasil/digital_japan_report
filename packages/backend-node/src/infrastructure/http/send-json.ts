import type { Response } from 'express';

/**
 * Envia JSON com o mesmo Content-Type do DRF, sem `charset`.
 *
 * @param response - Resposta HTTP.
 * @param status - Status HTTP.
 * @param body - Corpo serializável.
 */
export function sendJson(response: Response, status: number, body: unknown): void {
  const content = Buffer.from(JSON.stringify(body));
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json');
  response.setHeader('Content-Length', content.length);
  response.end(content);
}
