import type { Request } from 'express';
import { z } from 'zod';
import type { EntityService, ResourceService } from '../../../application/services/entity-service.js';
import { AUDIT_FIELDS, type FieldValues } from '../../../domain/core/entity.js';
import { toSnakeCase } from '../../snake-case.js';
import { readOrdering } from '../drf/ordering.js';
import { paginate } from '../drf/pagination.js';
import { parsePythonInteger } from '../drf/python-integer.js';
import { parseRequestBody } from '../drf/request-body.js';
import type { Action, Endpoint } from '../endpoint.js';
import { readCriteria } from './criteria.js';
import { PATHS } from './paths.js';
import { createPresenter } from './presenter.js';
import { parseEntity, type WriteTarget } from './schema.js';

type Present<Item> = (item: Item) => object;

/** Cadastro exposto na API: serviço, validação e formatos de resposta. */
export interface Resource<Item, Input> {
  readonly service: ResourceService<Item, Input>;
  /** Valida o corpo. Lança HttpError 400 com as mensagens por campo. */
  readonly parse: (data: unknown, target: WriteTarget) => Promise<Input>;
  readonly presentList: Present<Item>;
  readonly presentDetail: Present<Item>;
  /** Resposta de criação e alteração. */
  readonly presentWritten: Present<Item>;
}

/**
 * Localiza o registro da rota, que também precisa atender aos filtros da query.
 *
 * @param request - Requisição com `:id`.
 * @param service - Serviço do cadastro.
 * @returns Id e registro.
 * @throws NotFoundError quando o registro não existe; HttpError 400 para filtro inválido.
 */
async function locate<Item>(request: Request, service: ResourceService<Item, never>): Promise<{ id: number; item: Item }> {
  const criteria = await readCriteria(request, service);
  const id = parsePythonInteger(String(request.params.id)) ?? NaN;
  return { id, item: await service.find(id, criteria) };
}

/**
 * Cria as ações da coleção: listar e criar.
 *
 * @param resource - Cadastro exposto.
 * @returns Ações por método.
 */
function createCollectionActions<Item, Input>(resource: Resource<Item, Input>): Endpoint['actions'] {
  const { service, parse, presentList, presentWritten } = resource;
  const { fields, sort = ['id', ...AUDIT_FIELDS, ...Object.keys(fields)] } = service.definition;
  const sortFields = Object.fromEntries(sort.map((name) => [toSnakeCase(name), name]));
  return {
    /** Lista os registros em páginas. */
    GET: async (request) => {
      const listing = service.select(await readCriteria(request, service));
      return { status: 200, body: await paginate(request, listing, readOrdering(request, sortFields), presentList) };
    },
    /** Cria um registro. */
    POST: async (request) => {
      const input = await parse(await parseRequestBody(request), { id: null, isPartial: false });
      return { status: 201, body: presentWritten(await service.create(input)) };
    },
  };
}

/**
 * Cria as ações de um registro: ler, alterar e remover.
 *
 * @param resource - Cadastro exposto.
 * @returns Ações por método.
 */
function createItemActions<Item, Input>(resource: Resource<Item, Input>): Endpoint['actions'] {
  const { service, parse, presentDetail, presentWritten } = resource;
  /** Altera o registro; PUT exige os campos obrigatórios e mantém os que faltam. */
  const update = (isPartial: boolean): Action => async (request) => {
    const { id } = await locate(request, service);
    const input = await parse(await parseRequestBody(request), { id, isPartial });
    return { status: 200, body: presentWritten(await service.update(id, input)) };
  };
  return {
    /** Lê o registro. */
    GET: async (request) => ({ status: 200, body: presentDetail((await locate(request, service)).item) }),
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
 * Cria as rotas de um cadastro.
 *
 * @param resource - Cadastro exposto.
 * @returns Rotas da coleção e do registro.
 */
export function createResourceEndpoints<Item, Input>(resource: Resource<Item, Input>): Endpoint[] {
  const path = PATHS[resource.service.definition.name];
  return [
    { path, access: 'authenticated', actions: createCollectionActions(resource) },
    { path: `${path}:id/`, access: 'authenticated', actions: createItemActions(resource) },
  ];
}

/**
 * Cria as rotas de um cadastro sem regras próprias.
 *
 * @param service - Serviço do cadastro.
 * @param presentList - Formato na listagem; sem ele, vale o do detalhe.
 * @returns Rotas da coleção e do registro.
 */
export function createEntityEndpoints(service: EntityService, presentList?: Present<FieldValues>): Endpoint[] {
  const present = createPresenter(service.definition);
  return createResourceEndpoints({
    service,
    /** Valida os campos descritos no cadastro. */
    parse: async (data, target) => (await parseEntity(service, data, target, z.object({}))).values,
    presentList: presentList ?? present,
    presentDetail: present,
    presentWritten: present,
  });
}
