import type { Request } from 'express';
import type { EntityService } from '../../../application/services/entity-service.js';
import { AUDIT_FIELDS, type EntityName } from '../../../domain/core/entity.js';
import { toSnakeCase } from '../../snake-case.js';
import { readOrdering } from '../drf/ordering.js';
import { paginate } from '../drf/pagination.js';
import { parsePythonInteger } from '../drf/python-integer.js';
import { parseRequestBody } from '../drf/request-body.js';
import type { Action, Endpoint } from '../endpoint.js';
import { readCriteria } from './criteria.js';
import { createPresenter } from './presenter.js';
import { createEntityParser } from './schema.js';

/** Endereço de cada cadastro. */
const PATHS: Readonly<Record<EntityName, string>> = {
  email: '/api/emails/',
  cellphone: '/api/cellphones/',
  wifi: '/api/wifi/',
  antiVirus: '/api/antivirus/',
  server: '/api/servers/',
  serverAccess: '/api/server-access/',
  serverErpAccess: '/api/erp-access/',
  dataDestroyed: '/api/data-destroyed/',
  penDrive: '/api/pen-drives/',
};

/**
 * Localiza o registro da rota, que também precisa atender aos filtros da query.
 *
 * @param request - Requisição com `:id`.
 * @param service - Serviço do cadastro.
 * @returns Id e registro.
 * @throws NotFoundError quando o registro não existe; HttpError 400 para filtro inválido.
 */
async function locate(request: Request, service: EntityService) {
  const criteria = await readCriteria(request, service);
  const id = parsePythonInteger(String(request.params.id)) ?? NaN;
  return { id, record: await service.find(id, criteria) };
}

/**
 * Cria as ações da coleção: listar e criar.
 *
 * @param service - Serviço do cadastro.
 * @returns Ações por método.
 */
function createCollectionActions(service: EntityService): Endpoint['actions'] {
  const { fields } = service.definition;
  const names = ['id', ...AUDIT_FIELDS, ...Object.keys(fields)];
  const sortFields = Object.fromEntries(names.map((name) => [toSnakeCase(name), name]));
  const present = createPresenter(service.definition);
  const parser = createEntityParser(service);
  return {
    /** Lista os registros em páginas. */
    GET: async (request) => {
      const listing = service.select(await readCriteria(request, service));
      return { status: 200, body: await paginate(request, listing, readOrdering(request, sortFields), present) };
    },
    /** Cria um registro. */
    POST: async (request) => {
      const values = await parser.parse(await parseRequestBody(request), false);
      return { status: 201, body: present(await service.create(values)) };
    },
  };
}

/**
 * Cria as ações de um registro: ler, alterar e remover.
 *
 * @param service - Serviço do cadastro.
 * @returns Ações por método.
 */
function createItemActions(service: EntityService): Endpoint['actions'] {
  const present = createPresenter(service.definition);
  const parser = createEntityParser(service);
  /** Altera o registro; PUT exige os campos obrigatórios e mantém os que faltam. */
  const update = (isPartial: boolean): Action => async (request) => {
    const { id } = await locate(request, service);
    const values = await parser.parse(await parseRequestBody(request), isPartial);
    return { status: 200, body: present(await service.update(id, values)) };
  };
  return {
    /** Lê o registro. */
    GET: async (request) => ({ status: 200, body: present((await locate(request, service)).record) }),
    PUT: update(false),
    PATCH: update(true),
    /** Remove o registro por soft delete. */
    DELETE: async (request) => {
      await service.remove((await locate(request, service)).id);
      return { status: 204 };
    },
  };
}

/**
 * Cria as rotas de um cadastro dependente.
 *
 * @param service - Serviço do cadastro.
 * @returns Rotas da coleção e do registro.
 */
export function createEntityEndpoints(service: EntityService): Endpoint[] {
  const path = PATHS[service.definition.name];
  return [
    { path, access: 'authenticated', actions: createCollectionActions(service) },
    { path: `${path}:id/`, access: 'authenticated', actions: createItemActions(service) },
  ];
}
