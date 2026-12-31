import { z } from 'zod';
import type { ResourceService } from '../../../application/services/entity-service.js';
import { listDefaults, type EntityDefinition, type Field, type FieldValue, type FieldValues } from '../../../domain/core/entity.js';
import { toSnakeCase } from '../../snake-case.js';
import { charField, rejectTaken } from '../drf/fields.js';
import { parseFields } from '../drf/parse-fields.js';
import { booleanField, dateField, integerField, referenceField, timestampField } from '../drf/typed-fields.js';

/** Esquemas por nome público. */
export type Shape = Record<string, z.ZodType<FieldValue | undefined>>;

/** Parte do serviço usada para validar o corpo. */
export type ValidatingService = Pick<ResourceService<unknown, unknown>, 'definition' | 'hasParent' | 'isTaken'>;

/** O que está sendo gravado. */
export interface WriteTarget {
  /** Registro em alteração, ou `null` na criação. */
  readonly id: number | null;
  /** Se qualquer campo pode faltar. */
  readonly isPartial: boolean;
}

/**
 * Cria a validação de um campo de texto.
 *
 * @param service - Serviço do cadastro.
 * @param name - Nome do campo.
 * @param field - Campo do cadastro.
 * @param target - O que está sendo gravado.
 * @returns Esquema Zod do campo.
 */
function buildText(
  service: ValidatingService,
  name: string,
  field: Extract<Field, { type: 'text' }>,
  { id }: WriteTarget,
): z.ZodType<FieldValue> {
  const message = `${service.definition.name} com este ${toSnakeCase(name).replaceAll('_', ' ')} já existe.`;
  const before = field.unique ? [rejectTaken((value) => service.isTaken(name, value, id), message)] : [];
  const { maxLength = Infinity } = field;
  const schema = charField({ maxLength, allowBlank: field.default !== undefined, before });
  return field.default === null ? schema.nullable() : schema;
}

/**
 * Cria a validação de um campo.
 *
 * @param service - Serviço que confere vínculos e valores repetidos.
 * @param name - Nome do campo.
 * @param field - Campo do cadastro.
 * @param target - O que está sendo gravado.
 * @returns Esquema Zod do campo.
 */
function buildField(service: ValidatingService, name: string, field: Field, target: WriteTarget): z.ZodType<FieldValue> {
  switch (field.type) {
    case 'text': return buildText(service, name, field, target);
    case 'boolean': return booleanField();
    case 'integer': return integerField();
    case 'date': return field.default === null ? dateField().nullable() : dateField();
    case 'timestamp': return field.default === null ? timestampField().nullable() : timestampField();
    case 'reference': return referenceField((id) => service.hasParent(field.to, id));
  }
}

/**
 * Cria a validação de cada campo do corpo, com os nomes da API.
 *
 * @param service - Serviço do cadastro.
 * @param target - O que está sendo gravado.
 * @returns Esquemas por nome público.
 */
export function buildShape(service: ValidatingService, target: WriteTarget): Shape {
  const defaults = listDefaults(service.definition);
  return Object.fromEntries(Object.entries(service.definition.fields).map(([name, field]) => {
    const schema = buildField(service, name, field, target);
    return [toSnakeCase(name), target.isPartial || Object.hasOwn(defaults, name) ? schema.optional() : schema];
  }));
}

/**
 * Separa os campos próprios do cadastro que foram enviados.
 *
 * @param definition - Cadastro.
 * @param data - Dados validados, com os nomes da API.
 * @returns Valores com os nomes do domínio.
 */
export function pickValues({ fields }: EntityDefinition, data: Readonly<Record<string, unknown>>): FieldValues {
  return Object.fromEntries(Object.keys(fields).flatMap((name) => {
    const value = data[toSnakeCase(name)] as FieldValue | undefined;
    return value === undefined ? [] : [[name, value]];
  }));
}

/**
 * Valida o corpo a partir da descrição do cadastro.
 *
 * Campos desconhecidos e os de auditoria são ignorados, como no Django.
 *
 * @param service - Serviço do cadastro.
 * @param data - Corpo interpretado.
 * @param target - O que está sendo gravado.
 * @param extra - Campos que não pertencem ao cadastro, como as listas de vínculos.
 * @returns Só os campos enviados: os do cadastro, com os nomes do domínio, e os extras.
 * @throws HttpError 400 com as mensagens de todos os campos.
 */
export async function parseEntity<T extends z.ZodRawShape>(
  service: ValidatingService,
  data: unknown,
  target: WriteTarget,
  extra: z.ZodObject<T>,
): Promise<{ values: FieldValues; extra: z.infer<z.ZodObject<T>> }> {
  const body = await parseFields(z.object({ ...extra.shape, ...buildShape(service, target) }), data);
  // Os nomes do cadastro só existem em execução, então o Zod não separa os tipos dos extras.
  return { values: pickValues(service.definition, body), extra: body as unknown as z.infer<z.ZodObject<T>> };
}
