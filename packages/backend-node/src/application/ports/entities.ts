import type { FieldValues, ParentName } from '../../domain/core/entity.js';
import type { Slice } from '../listing.js';

/** Condições que um registro precisa atender. */
export interface Criteria {
  /** Valor exato por campo. */
  readonly equals: FieldValues;
  /** Termos que precisam aparecer em algum campo de busca. */
  readonly search: readonly string[];
}

/** Acesso a um cadastro. Registro removido não aparece em nenhuma operação. */
export interface EntityRepository {
  count(criteria: Criteria): Promise<number>;
  list(criteria: Criteria, slice: Slice<string>): Promise<FieldValues[]>;
  /** Devolve `null` quando o registro não existe ou não atende às condições. */
  find(id: number, criteria: Criteria): Promise<FieldValues | null>;
  /** Exige todos os campos do cadastro e a auditoria. */
  create(values: FieldValues): Promise<FieldValues>;
  /** Altera só os campos informados. Devolve `null` quando o registro não existe. */
  update(id: number, values: FieldValues): Promise<FieldValues | null>;
}

/** Consulta aos cadastros principais. */
export interface ParentRepository {
  /** Informa se o registro existe e não foi removido. */
  exists(parent: ParentName, id: number): Promise<boolean>;
}
