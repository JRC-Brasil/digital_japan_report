import type { RequestHandler } from 'express';
import { HttpError } from '../drf/errors.js';

const HOST = /^([a-z0-9.-]+|\[[a-f0-9]*:[a-f0-9.:]+\])(?::[0-9]+)?$/;
const DEVELOPMENT_HOSTS = ['.localhost', '127.0.0.1', '[::1]'];

/**
 * Extrai o domínio do header Host, sem porta nem ponto final.
 *
 * @param header - Valor do header.
 * @returns Domínio em minúsculas, vazio quando inválido.
 */
function readDomain(header: string): string {
  return HOST.exec(header.toLowerCase())?.[1]?.replace(/\.$/, '') ?? '';
}

/**
 * Compara o domínio com um padrão de `ALLOWED_HOSTS`.
 *
 * @param domain - Domínio recebido.
 * @param pattern - Domínio exato, `.dominio` para incluir subdomínios, ou `*`.
 * @returns `true` quando o domínio é aceito.
 */
function matchesPattern(domain: string, pattern: string): boolean {
  if (pattern === '*') return true;
  if (!pattern.startsWith('.')) return domain === pattern;
  return domain === pattern.slice(1) || domain.endsWith(pattern);
}

/**
 * Recusa com 400 a requisição cujo Host não está em `ALLOWED_HOSTS`.
 *
 * @param allowedHosts - Padrões aceitos.
 * @param debug - Com a lista vazia em desenvolvimento, aceita só a máquina local.
 * @returns Middleware Express.
 */
export function createHostCheck(allowedHosts: readonly string[], debug: boolean): RequestHandler {
  const useDefaults = debug && allowedHosts.length === 0;
  const patterns = (useDefaults ? DEVELOPMENT_HOSTS : allowedHosts).map((pattern) => pattern.toLowerCase());
  return (request, _response, next) => {
    const domain = readDomain(request.headers.host ?? '');
    if (domain !== '' && patterns.some((pattern) => matchesPattern(domain, pattern))) return next();
    throw new HttpError(400, { detail: 'Host não permitido.' });
  };
}
