import { z } from 'zod';
import type { EntityService } from '../../../application/services/entity-service.js';
import { listDefaults, type Field, type FieldValue, type FieldValues } from '../../../domain/core/entity.js';
import { toSnakeCase } from '../../snake-case.js';
import { charField } from '../drf/fields.js';
import { parseFields } from '../drf/parse-fields.js';
import { booleanField, integerField, referenceField, timestampField } from '../drf/typed-fields.js';

type Shape = Record<string, z.ZodType<FieldValue | undefined>>;

/** Validação do corpo de um cadastro. */
export interface EntityParser {
  /** Lê os campos do corpo. `isPartial` aceita a falta de qualquer campo. */
  parse(data: unknown, isPartial: boolean): Promise<FieldValues>;
}

/**
 * Cria a validação de um campo.
 *
 * @param field - Campo do cadastro.
 * @param service - Serviço que confere os vínculos.
 * @returns Esquema Zod do campo.
 */
function buildField(field: Field, service: EntityService): z.ZodType<FieldValue> {
  switch (field.type) {
    case 'text': return charField({ maxLength: field.maxLength, allowBlank: field.default !== undefined });
    case 'boolean': return booleanField();
    case 'integer': return integerField();
    case 'timestamp': return field.default === null ? timestampField().nullable() : timestampField();
    case 'reference': return referenceField((id) => service.hasParent(field.to, id));
  }
}

/**
 * Cria a validação de cada campo do corpo, com os nomes da API.
 *
 * @param service - Serviço do cadastro.
 * @param isPartial - Se qualquer campo pode faltar.
 * @returns Esquemas por nome público.
 */
function buildShape(service: EntityService, isPartial: boolean): Shape {
  const defaults = listDefaults(service.definition);
  return Object.fromEntries(Object.entries(service.definition.fields).map(([name, field]) => {
    const schema = buildField(field, service);
    return [toSnakeCase(name), isPartial || Object.hasOwn(defaults, name) ? schema.optional() : schema];
  }));
}

/**
 * Cria a validação do corpo a partir da descrição do cadastro.
 *
 * Campos desconhecidos e os de auditoria são ignorados, como no Django.
 *
 * @param service - Serviço do cadastro.
 * @returns Validação de criação e alteração.
 */
export function createEntityParser(service: EntityService): EntityParser {
  const names = Object.keys(service.definition.fields);
  const complete = z.object(buildShape(service, false));
  const partial = z.object(buildShape(service, true));
  return {
    /** Valida e devolve só os campos enviados, com os nomes do domínio. */
    parse: async (data, isPartial) => {
      const values = await parseFields(isPartial ? partial : complete, data);
      return Object.fromEntries(names.flatMap((name) => {
        const value = values[toSnakeCase(name)];
        return value === undefined ? [] : [[name, value]];
      }));
    },
  };
}
