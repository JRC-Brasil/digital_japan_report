import type { Request } from 'express';
import { AuthenticationError } from '../../../application/errors.js';
import type { AuthService } from '../../../application/services/auth-service.js';
import type { User } from '../../../domain/auth/user.js';
import { notAuthenticated } from '../drf/errors.js';

/**
 * Lê o token do header Authorization.
 *
 * Esquema diferente de `Bearer` conta como ausência de credencial.
 *
 * @param header - Valor do header.
 * @returns Token, ou `null` quando não há credencial Bearer.
 * @throws AuthenticationError quando o header não tem exatamente duas partes.
 */
function readBearerToken(header: string): string | null {
  const [scheme, token, ...rest] = header.split(/\s+/).filter((part) => part !== '');
  if (scheme !== 'Bearer') return null;
  if (token !== undefined && rest.length === 0) return token;
  throw new AuthenticationError(
    'Authorization header must contain two space-delimited values',
    { code: 'bad_authorization_header' },
  );
}

/**
 * Identifica o usuário da requisição.
 *
 * @param request - Requisição HTTP.
 * @param auth - Serviço de autenticação.
 * @returns Usuário ativo.
 * @throws AuthenticationError quando não há credencial válida.
 */
export async function authenticateRequest(request: Request, auth: AuthService): Promise<User> {
  const token = readBearerToken(request.headers.authorization ?? '');
  if (token === null) throw notAuthenticated();
  return auth.authenticate(token);
}
