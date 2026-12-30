import type { Request } from 'express';
import type { AuthService } from '../../../application/services/auth-service.js';
import type { User } from '../../../domain/auth/user.js';
import { notAuthenticated } from '../drf/errors.js';
import { parseFields } from '../drf/parse-fields.js';
import { parseRequestBody } from '../drf/request-body.js';
import type { Endpoint, Reply } from '../endpoint.js';
import { createRegistrationSchema, loginSchema, refreshSchema } from './schemas.js';

/**
 * Serializa o usuário sem dados sensíveis.
 *
 * @param user - Usuário do domínio.
 * @returns Campos públicos do contrato.
 */
function presentUser({ id, username, email, isStaff }: User): object {
  return { id, username, email, is_staff: isStaff };
}

/**
 * Lê o refresh token do corpo.
 *
 * @param request - Requisição HTTP.
 * @returns Refresh token recebido.
 */
async function readRefresh(request: Request): Promise<string> {
  return (await parseFields(refreshSchema, await parseRequestBody(request))).refresh;
}

/**
 * Cria as cinco rotas de autenticação.
 *
 * @param auth - Serviço de autenticação.
 * @returns Rotas em `/api/auth/`.
 */
export function createAuthEndpoints(auth: AuthService): Endpoint[] {
  const registrationSchema = createRegistrationSchema((username) => auth.isUsernameTaken(username));

  /** Troca usuário e senha por tokens. */
  const login = async (request: Request): Promise<Reply> => {
    const { username, password } = await parseFields(loginSchema, await parseRequestBody(request));
    return { status: 200, body: await auth.login(username, password) };
  };
  /** Troca o refresh token por um novo par. */
  const refresh = async (request: Request): Promise<Reply> => {
    const tokens = await auth.refresh(await readRefresh(request));
    return { status: 200, body: { access: tokens.access, refresh: tokens.refresh } };
  };
  /** Invalida o refresh token. */
  const logout = async (request: Request): Promise<Reply> => {
    await auth.logout(await readRefresh(request));
    return { status: 200, body: {} };
  };
  /** Devolve o usuário logado. */
  const me = async (_request: Request, user: User | null): Promise<Reply> => {
    if (!user) throw notAuthenticated();
    return { status: 200, body: presentUser(user) };
  };
  /** Cria um usuário comum. */
  const register = async (request: Request): Promise<Reply> => {
    const registration = await parseFields(registrationSchema, await parseRequestBody(request));
    return { status: 201, body: presentUser(await auth.register(registration)) };
  };

  return [
    { path: '/api/auth/login/', access: 'public', actions: { POST: login } },
    { path: '/api/auth/refresh/', access: 'public', actions: { POST: refresh } },
    { path: '/api/auth/logout/', access: 'public', actions: { POST: logout } },
    { path: '/api/auth/me/', access: 'authenticated', actions: { GET: me } },
    { path: '/api/auth/register/', access: 'staff', actions: { POST: register } },
  ];
}
