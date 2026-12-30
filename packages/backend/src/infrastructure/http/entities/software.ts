import type { EntityService } from '../../../application/services/entity-service.js';
import type { FieldValues } from '../../../domain/core/entity.js';
import type { Endpoint } from '../endpoint.js';
import { createEntityEndpoints } from './endpoints.js';

/**
 * Formata um software na listagem.
 *
 * @param values - Software.
 * @returns Corpo com os nomes usados pelo frontend.
 */
function presentSummary(values: FieldValues): object {
  return {
    id: values.id,
    software_name: values.softwareName,
    license_key: values.key,
    license_type: values.typeLicence,
    quantity: values.quantity,
    in_use: values.onUse,
    expires_at: values.expiresAt,
  };
}

/**
 * Cria as rotas de software.
 *
 * @param service - Serviço de software.
 * @returns Rotas da coleção e do registro.
 */
export function createSoftwareEndpoints(service: EntityService): Endpoint[] {
  return createEntityEndpoints(service, presentSummary);
}
