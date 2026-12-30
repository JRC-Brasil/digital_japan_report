import { z } from 'zod';
import type { CollaboratorInput, CollaboratorItem, CollaboratorService } from '../../../application/services/collaborator-service.js';
import { CELLPHONE, EMAIL } from '../../../domain/core/dependents.js';
import { AUDIT_FIELDS, type EntityDefinition } from '../../../domain/core/entity.js';
import { COLLABORATOR } from '../../../domain/core/principals.js';
import { idListField, objectListField } from '../drf/list-field.js';
import type { Endpoint } from '../endpoint.js';
import { createResourceEndpoints } from './endpoints.js';
import { createPresenter } from './presenter.js';
import { buildShape, parseEntity, pickValues, type WriteTarget } from './schema.js';

/** E-mail enviado junto com o colaborador, sem o campo do dono. */
const NESTED_EMAIL: EntityDefinition = {
  ...EMAIL,
  fields: Object.fromEntries(Object.entries(EMAIL.fields).filter(([name]) => name !== 'collaborator')),
};

const presentValues = createPresenter(COLLABORATOR);
const presentEmail = createPresenter(EMAIL);
const presentCellphone = createPresenter(CELLPHONE);
const presentNestedEmail = createPresenter(NESTED_EMAIL, AUDIT_FIELDS);

/**
 * Valida o corpo de um colaborador.
 *
 * @param service - Serviço de colaboradores.
 * @param data - Corpo interpretado.
 * @param target - O que está sendo gravado.
 * @returns Campos, e-mails e vínculos enviados.
 * @throws HttpError 400 com as mensagens por campo.
 */
async function parseCollaborator(service: CollaboratorService, data: unknown, target: WriteTarget): Promise<CollaboratorInput> {
  const email = z.object(buildShape({
    definition: NESTED_EMAIL,
    /** E-mail aninhado não tem vínculo a conferir. */
    hasParent: async () => false,
    /** E-mail pode se repetir. */
    isTaken: async () => false,
  }, target));
  const { values, extra } = await parseEntity(service, data, target, z.object({
    emails: objectListField(email).optional(),
    software_ids: idListField().optional(),
    machine_ids: idListField().optional(),
  }));
  return {
    values,
    emails: extra.emails?.map((item) => pickValues(NESTED_EMAIL, item)),
    softwareIds: extra.software_ids,
    machineIds: extra.machine_ids,
  };
}

/**
 * Formata um colaborador na listagem.
 *
 * @param item - Colaborador.
 * @returns Corpo com os nomes usados pelo frontend.
 */
function presentSummary({ values, emails, cellphones, hasServerAccess, hasErpAccess }: CollaboratorItem): object {
  return {
    id: values.id,
    name: values.fullName,
    domain_user: values.domainUser,
    department: values.office,
    status: values.status,
    fired: values.fired,
    date_hired: values.dateHired,
    has_server_access: hasServerAccess,
    has_erp_access: hasErpAccess,
    has_internet_access: values.permAcessInternet,
    has_cellphone: cellphones.length > 0,
    email: emails[0]?.email ?? null,
  };
}

/**
 * Cria as rotas de colaboradores.
 *
 * @param service - Serviço de colaboradores.
 * @returns Rotas da coleção e do registro.
 */
export function createCollaboratorEndpoints(service: CollaboratorService): Endpoint[] {
  return createResourceEndpoints({
    service,
    /** Valida campos, e-mails e vínculos. */
    parse: (data, target) => parseCollaborator(service, data, target),
    presentList: presentSummary,
    /** Formata o detalhe, com e-mails e celulares completos. */
    presentDetail: ({ values, emails, cellphones }) => ({
      id: values.id, emails: emails.map(presentEmail), cellphones: cellphones.map(presentCellphone), ...presentValues(values),
    }),
    /** Formata a gravação, com os e-mails como foram enviados. */
    presentWritten: ({ values, emails }) => ({
      id: values.id, emails: emails.map(presentNestedEmail), ...presentValues(values),
    }),
  });
}
