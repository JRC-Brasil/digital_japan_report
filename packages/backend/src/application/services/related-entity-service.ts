import type { EntityDefinition, FieldValue, FieldValues, ParentName } from '../../domain/core/entity.js';
import type { Listing } from '../listing.js';
import type { Criteria, UnitOfWork } from '../ports/entities.js';
import { EntityService, type ResourceService } from './entity-service.js';

/** Cadastro que é lido junto com dados de outros cadastros. */
export abstract class RelatedEntityService<Item, Input> implements ResourceService<Item, Input> {
  private readonly base: EntityService;

  /**
   * @param definition - Cadastro atendido.
   * @param store - Acesso aos cadastros, com transação.
   */
  constructor(readonly definition: EntityDefinition, protected readonly store: UnitOfWork) {
    this.base = new EntityService(definition, store);
  }

  abstract create(input: Input): Promise<Item>;
  abstract update(id: number, input: Input): Promise<Item>;
  /** Junta os dados relacionados com um número fixo de consultas. */
  protected abstract attach(records: readonly FieldValues[]): Promise<Item[]>;

  /**
   * Seleciona registros para contar ou ler em trechos.
   *
   * @param criteria - Condições dos registros.
   * @returns Lista dos registros com os dados relacionados.
   */
  select(criteria: Criteria): Listing<Item, string> {
    const listing = this.base.select(criteria);
    return {
      count: listing.count,
      /** Lê um trecho dos registros. */
      list: async (slice) => this.attach(await listing.list(slice)),
    };
  }

  /**
   * Busca um registro.
   *
   * @param id - Id do registro.
   * @param criteria - Condições que ele também precisa atender.
   * @returns Registro com os dados relacionados.
   * @throws NotFoundError quando não existe, foi removido ou não atende às condições.
   */
  async find(id: number, criteria: Criteria): Promise<Item> {
    return this.attachOne(await this.base.find(id, criteria));
  }

  /**
   * Remove um registro por soft delete. Os vínculos dele continuam ativos.
   *
   * @param id - Id do registro.
   * @throws NotFoundError quando não existe ou já foi removido.
   */
  remove(id: number): Promise<void> {
    return this.base.remove(id);
  }

  /**
   * Informa se um colaborador ou máquina pode receber vínculo.
   *
   * @param parent - Cadastro principal.
   * @param id - Id do registro.
   * @returns `true` se existe e não foi removido.
   */
  hasParent(parent: ParentName, id: number): Promise<boolean> {
    return this.base.hasParent(parent, id);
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
    return this.base.isTaken(field, value, exceptId);
  }

  /**
   * Junta os dados relacionados de um único registro.
   *
   * @param record - Registro.
   * @returns Registro com os dados relacionados.
   */
  protected async attachOne(record: FieldValues): Promise<Item> {
    const [item] = await this.attach([record]);
    if (item !== undefined) return item;
    throw new Error(`Cadastro "${this.definition.name}" ${String(record.id)} sem dados relacionados; esperado 1 item.`);
  }
}
