import type { Request } from 'express';

/**
 * Monta a origem usada nos endereços absolutos das respostas.
 *
 * @param request - Requisição HTTP.
 * @returns Protocolo e host, respeitando `X-Forwarded-Proto`.
 */
export function buildOrigin(request: Request): string {
  const forwarded = String(request.headers['x-forwarded-proto'] ?? '').split(',')[0]?.trim();
  return `${forwarded === 'https' ? 'https' : 'http'}://${request.headers.host}`;
}
