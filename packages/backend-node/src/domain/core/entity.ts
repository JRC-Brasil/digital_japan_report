import type { Timestamp } from '../shared/timestamp.js';

/** Cadastros principais, dos quais os dependentes fazem parte. */
export type ParentName = 'collaborator' | 'machine';

/** Cadastros que pertencem a um colaborador ou a uma máquina. */
export type EntityName =
  | 'antiVirus' | 'cellphone' | 'dataDestroyed' | 'email' | 'penDrive'
  | 'server' | 'serverAccess' | 'serverErpAccess' | 'wifi';

/** Texto com tamanho máximo. Com `default`, pode faltar e pode ser vazio. */
export interface TextField {
  readonly type: 'text';
  readonly maxLength: number;
  readonly default?: '';
}

/** Verdadeiro ou falso, sempre com valor padrão. */
export interface BooleanField {
  readonly type: 'boolean';
  readonly default: boolean;
}

/** Inteiro de 32 bits obrigatório. */
export interface IntegerField {
  readonly type: 'integer';
}

/** Instante. Com `default`, pode faltar e pode ser nulo. */
export interface TimestampField {
  readonly type: 'timestamp';
  readonly default?: null;
}

/** Vínculo obrigatório com um cadastro principal que não foi removido. */
export interface ReferenceField {
  readonly type: 'reference';
  readonly to: ParentName;
}

/** Campo de um cadastro. */
export type Field = TextField | BooleanField | IntegerField | TimestampField | ReferenceField;

/** Valor de um campo. Vínculo é o id; instante é o texto de `Timestamp`. */
export type FieldValue = string | number | boolean | Timestamp | null;

/** Valores por nome de campo. */
export type FieldValues = Readonly<Record<string, FieldValue>>;

/** Cadastro descrito pelos seus campos e pelas consultas que aceita. */
export interface EntityDefinition {
  readonly name: EntityName;
  /** Campos próprios, na ordem do contrato. Id e auditoria são comuns a todos. */
  readonly fields: Readonly<Record<string, Field>>;
  readonly filters: readonly string[];
  readonly search: readonly string[];
  /** `null` deixa a ordem a critério do banco. */
  readonly defaultSort: string | null;
}

/** Campos de auditoria, presentes em todo cadastro. */
export const AUDIT_FIELDS = ['createdAt', 'updatedAt', 'deletedAt'] as const;

/**
 * Reúne os valores padrão de um cadastro.
 *
 * @param definition - Cadastro.
 * @returns Valor de cada campo que pode faltar na criação.
 */
export function listDefaults({ fields }: EntityDefinition): FieldValues {
  const optional = Object.entries(fields).flatMap(([name, field]) => (
    'default' in field && field.default !== undefined ? [[name, field.default] as const] : []
  ));
  return Object.fromEntries(optional);
}
