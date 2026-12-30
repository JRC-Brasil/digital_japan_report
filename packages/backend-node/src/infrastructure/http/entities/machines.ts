import { z } from 'zod';
import type { MachineInput, MachineItem, MachineService } from '../../../application/services/machine-service.js';
import { MACHINE } from '../../../domain/core/principals.js';
import { idField } from '../drf/typed-fields.js';
import type { Endpoint } from '../endpoint.js';
import { createResourceEndpoints } from './endpoints.js';
import { createPresenter } from './presenter.js';
import { parseEntity, type WriteTarget } from './schema.js';

const presentValues = createPresenter(MACHINE);

/**
 * Valida o corpo de uma máquina.
 *
 * @param service - Serviço de máquinas.
 * @param data - Corpo interpretado.
 * @param target - O que está sendo gravado.
 * @returns Campos e vínculo enviados.
 * @throws HttpError 400 com as mensagens por campo.
 */
async function parseMachine(service: MachineService, data: unknown, target: WriteTarget): Promise<MachineInput> {
  /** Recusa colaborador inexistente ou removido; o desligado é aceito. */
  const checkCollaborator = async (id: number): Promise<string | null> => (
    await service.hasParent('collaborator', id) ? null : 'Colaborador nao encontrado.'
  );
  const schema = z.object({ collaborator_id: idField(checkCollaborator).nullable().optional() });
  const { values, extra } = await parseEntity(service, data, target, schema);
  return { values, collaboratorId: extra.collaborator_id };
}

/**
 * Formata o colaborador vinculado.
 *
 * @param item - Máquina.
 * @returns Id e nome, nulos sem vínculo.
 */
function presentOwner({ owner }: MachineItem): object {
  return { collaborator_id: owner?.id ?? null, collaborator_name: owner?.name ?? null };
}

/**
 * Formata uma máquina na listagem.
 *
 * @param item - Máquina.
 * @returns Corpo com os nomes usados pelo frontend.
 */
function presentSummary(item: MachineItem): object {
  const { values, hasAntivirus } = item;
  return {
    id: values.id,
    hostname: values.hostname,
    model: values.model,
    service_tag: values.serviceTag,
    ip: values.ip,
    mac_address: values.macAddress,
    operational_system: values.operacionalSystem,
    encrypted: values.cryptoDisk || values.cryptoUsb || values.cryptoMemoryCard,
    antivirus: hasAntivirus,
    ...presentOwner(item),
    machine_type: values.type,
  };
}

/**
 * Cria as rotas de máquinas.
 *
 * @param service - Serviço de máquinas.
 * @returns Rotas da coleção e do registro.
 */
export function createMachineEndpoints(service: MachineService): Endpoint[] {
  return createResourceEndpoints({
    service,
    /** Valida campos e vínculo. */
    parse: (data, target) => parseMachine(service, data, target),
    presentList: presentSummary,
    /** Formata o detalhe, com o colaborador vinculado. */
    presentDetail: (item) => ({ id: item.values.id, ...presentOwner(item), ...presentValues(item.values) }),
    /** Formata a gravação, sem o colaborador. */
    presentWritten: ({ values }) => presentValues(values),
  });
}
