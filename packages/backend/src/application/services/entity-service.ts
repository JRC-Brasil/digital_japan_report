import { listDefaults, type EntityDefinition, type FieldValue, type FieldValues, type ParentName } from '../../domain/core/entity.js';
import { toTimestamp } from '../../domain/shared/timestamp.js';
import { NotFoundError } from '../errors.js';
import type { Listing } from '../listing.js';
import type { Criteria, EntityRepository, EntityStore, ParentRepository } from '../ports/entities.js';

/**
 * Exige que o registro exista.
 *
 * @param record - Registro encontrado, ou `null`.
 * @returns Registro.
 * @throws NotFoundError quando é `null`.
 */
function requireRecord(record: FieldValues | null): FieldValues {
  if (record) return record;
  throw new NotFoundError('Não encontrado.');
}

/** Operações que todo cadastro oferece. `Item` é o registro lido e `Input`, os dados gravados. */
export interface ResourceService<Item, Input> {
  readonly definition: EntityDefinition;
  select(criteria: Criteria): Listing<Item, string>;
  find(id: number, criteria: Criteria): Promise<Item>;
  create(input: Input): Promise<Item>;
  update(id: number, input: Input): Promise<Item>;
  remove(id: number): Promise<void>;
  hasParent(parent: ParentName, id: number): Promise<boolean>;
  isTaken(field: string, value: FieldValue, exceptId: number | null): Promise<boolean>;
}

/** Operações de um cadastro sem regras próprias. */
export class EntityService implements ResourceService<FieldValues, FieldValues> {
  private readonly entities: EntityRepository;
  private readonly parents: ParentRepository;

  /**
   * @param definition - Cadastro atendido.
   * @param store - Acesso aos cadastros.
   */
  constructor(readonly definition: EntityDefinition, store: EntityStore) {
    this.entities = store.entities(definition);
    this.parents = store.parents;
  }

  /**
   * Seleciona registros para contar ou ler em trechos.
   *
   * @param criteria - Condições dos registros.
   * @returns Lista dos registros que atendem às condições.
   */
  select(criteria: Criteria): Listing<FieldValues, string> {
    return {
      /** Conta os registros. */
      count: () => this.entities.count(criteria),
      /** Lê um trecho dos registros. */
      list: (slice) => this.entities.list(criteria, slice),
    };
  }

  /**
   * Busca um registro.
   *
   * @param id - Id do registro.
   * @param criteria - Condições que ele também precisa atender.
   * @returns Registro.
   * @throws NotFoundError quando não existe, foi removido ou não atende às condições.
   */
  async find(id: number, criteria: Criteria): Promise<FieldValues> {
    return requireRecord(await this.entities.find(id, criteria));
  }

  /**
   * Cria um registro, com os valores padrão nos campos que faltam.
   *
   * @param values - Campos validados.
   * @returns Registro criado.
   */
  create(values: FieldValues): Promise<FieldValues> {
    const now = toTimestamp(new Date());
    return this.entities.create({ ...listDefaults(this.definition), ...values, createdAt: now, updatedAt: now });
  }

  /**
   * Altera só os campos informados.
   *
   * @param id - Id do registro.
   * @param values - Campos validados.
   * @returns Registro atualizado.
   * @throws NotFoundError quando não existe ou foi removido.
   */
  async update(id: number, values: FieldValues): Promise<FieldValues> {
    return requireRecord(await this.entities.update(id, { ...values, updatedAt: toTimestamp(new Date()) }));
  }

  /**
   * Remove um registro por soft delete: ele continua no banco com `deletedAt`.
   *
   * @param id - Id do registro.
   * @throws NotFoundError quando não existe ou já foi removido.
   */
  async remove(id: number): Promise<void> {
    requireRecord(await this.entities.update(id, { deletedAt: toTimestamp(new Date()) }));
  }

  /**
   * Informa se um colaborador ou máquina pode receber vínculo.
   *
   * @param parent - Cadastro principal.
   * @param id - Id do registro.
   * @returns `true` se existe e não foi removido.
   */
  hasParent(parent: ParentName, id: number): Promise<boolean> {
    return this.parents.exists(parent, id);
  }

  /**
   * Informa se outro registro não removido já usa o valor.
   *
   * @param field - Campo que não pode se repetir.
   * @param value - Valor recebido.
   * @param exceptId - Registro em alteração, ou `null` na criação.
   * @returns `true` se o valor está em uso.
   */
  isTaken(field: string, value: FieldValue, exceptId: number | null): Promise<boolean> {
    return this.entities.isTaken(field, value, exceptId);
  }
}
