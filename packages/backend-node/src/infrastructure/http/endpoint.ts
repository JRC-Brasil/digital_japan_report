import type { Express, Request, RequestHandler, Response } from 'express';
import type { AuthService } from '../../application/services/auth-service.js';
import type { User } from '../../domain/auth/user.js';
import { authenticateRequest } from './auth/bearer.js';
import { methodNotAllowed, permissionDenied } from './drf/errors.js';
import { negotiateContent } from './drf/negotiation.js';
import { createSlashRedirect } from './middleware/append-slash.js';
import { sendJson } from './send-json.js';

/** Quem pode usar a rota. */
export type Access = 'public' | 'authenticated' | 'staff';

/** Resposta de uma ação. Sem `body`, a resposta sai vazia. */
export interface Reply {
  readonly status: number;
  readonly body?: unknown;
}

/** Ação de um método HTTP. `user` só é `null` em rota pública. */
export type Action = (request: Request, user: User | null) => Promise<Reply>;

/** Rota da API com as ações por método, equivalente a uma `APIView`. */
export interface Endpoint {
  readonly path: string;
  readonly access: Access;
  readonly actions: Partial<Record<'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', Action>>;
}

/** Dependências para montar rotas. */
export interface EndpointDependencies {
  readonly auth: AuthService;
  readonly debug: boolean;
}

/**
 * Lista os métodos aceitos, na ordem do header Allow do DRF.
 *
 * @param actions - Ações da rota.
 * @returns Valor do header Allow.
 */
function listAllowedMethods(actions: Endpoint['actions']): string {
  const methods = Object.keys(actions);
  return [...methods, ...(actions.GET ? ['HEAD'] : []), 'OPTIONS'].join(', ');
}

/**
 * Autentica a requisição e confere a permissão da rota.
 *
 * @param request - Requisição HTTP.
 * @param access - Permissão exigida.
 * @param auth - Serviço de autenticação.
 * @returns Usuário autenticado, ou `null` em rota pública.
 * @throws AuthenticationError sem credencial válida; HttpError 403 sem permissão.
 */
async function authorize(request: Request, access: Access, auth: AuthService): Promise<User | null> {
  if (access === 'public') return null;
  const user = await authenticateRequest(request, auth);
  if (access === 'staff' && !user.isStaff) throw permissionDenied();
  return user;
}

/**
 * Cria o tratador da rota, na mesma ordem do DRF: negociação de conteúdo,
 * autenticação, permissão, método e ação.
 *
 * @param endpoint - Rota da API.
 * @param auth - Serviço de autenticação.
 * @returns Tratador Express.
 */
function createHandler(endpoint: Endpoint, auth: AuthService): RequestHandler {
  const allowed = listAllowedMethods(endpoint.actions);
  return async (request: Request, response: Response): Promise<void> => {
    response.setHeader('Allow', allowed);
    response.setHeader('Vary', 'Accept, origin');
    negotiateContent(request);
    const user = await authorize(request, endpoint.access, auth);
    if (request.method === 'OPTIONS') return sendJson(response, 200, {});
    const method = request.method === 'HEAD' ? 'GET' : request.method;
    const action = endpoint.actions[method as keyof Endpoint['actions']];
    if (!action) throw methodNotAllowed(request.method);
    const reply = await action(request, user);
    if (reply.body === undefined) return void response.status(reply.status).end();
    sendJson(response, reply.status, reply.body);
  };
}

/**
 * Registra uma rota e o redirecionamento de quem esquece a barra final.
 *
 * @param app - Aplicação Express.
 * @param endpoint - Rota da API, terminada em barra.
 * @param dependencies - Dependências da rota.
 */
export function mountEndpoint(app: Express, endpoint: Endpoint, dependencies: EndpointDependencies): void {
  app.all(endpoint.path, createHandler(endpoint, dependencies.auth));
  app.all(endpoint.path.slice(0, -1), createSlashRedirect(dependencies.debug));
}
