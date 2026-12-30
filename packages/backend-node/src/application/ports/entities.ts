import type { EntityDefinition, FieldValue, FieldValues, ParentName } from '../../domain/core/entity.js';
import type { Timestamp } from '../../domain/shared/timestamp.js';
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
  /** Lê os registros que pertencem a algum dos cadastros principais informados. */
  listByParent(parent: ParentName, ids: readonly number[]): Promise<FieldValues[]>;
  /** Informa se outro registro usa o valor. `exceptId` é o registro em alteração. */
  isTaken(field: string, value: FieldValue, exceptId: number | null): Promise<boolean>;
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

/** Par de um vínculo N:N: o id de cada lado. */
export type Link = Readonly<Partial<Record<ParentName | 'software', number>>>;

/** Vínculos N:N entre dois cadastros. */
export interface LinkRepository {
  /** Remove por soft delete todos os vínculos ativos do lado informado. */
  removeAll(owner: Link, now: Timestamp): Promise<void>;
  /** Reativa o vínculo removido mais antigo do par. Devolve `false` se não houver. */
  restore(link: Link): Promise<boolean>;
  create(link: Link, now: Timestamp): Promise<void>;
}

/** Colaborador vinculado a uma máquina. */
export interface Owner {
  readonly id: number;
  readonly name: string;
}

/** Consulta aos responsáveis pelas máquinas. */
export interface OwnerRepository {
  /** Primeiro colaborador vinculado a cada máquina, mesmo que ele já tenha sido removido. */
  listByMachine(machineIds: readonly number[]): Promise<ReadonlyMap<number, Owner>>;
}

/** Acesso a todos os cadastros e vínculos. */
export interface EntityStore {
  readonly parents: ParentRepository;
  readonly owners: OwnerRepository;
  readonly machineLinks: LinkRepository;
  readonly softwareLinks: LinkRepository;
  entities(definition: EntityDefinition): EntityRepository;
}

/** Acesso que também agrupa escritas: ou todas são gravadas, ou nenhuma. */
export interface UnitOfWork extends EntityStore {
  transaction<T>(work: (store: EntityStore) => Promise<T>): Promise<T>;
}
