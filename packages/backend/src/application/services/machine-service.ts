import { ANTIVIRUS } from '../../domain/core/dependents.js';
import type { FieldValues } from '../../domain/core/entity.js';
import { MACHINE } from '../../domain/core/principals.js';
import type { Owner, UnitOfWork } from '../ports/entities.js';
import { EntityService } from './entity-service.js';
import { createLinks, replaceLinks } from './links.js';
import { RelatedEntityService } from './related-entity-service.js';

/** Máquina com o colaborador vinculado e a situação do antivírus. */
export interface MachineItem {
  readonly values: FieldValues;
  readonly owner: Owner | null;
  /** Se há registro de antivírus no ano corrente. */
  readonly hasAntivirus: boolean;
}

/** Dados para gravar uma máquina. */
export interface MachineInput {
  readonly values: FieldValues;
  /** `null` desfaz o vínculo; sem o campo, a alteração mantém o atual. */
  readonly collaboratorId?: number | null | undefined;
}

/** Máquinas com o vínculo de um único colaborador. */
export class MachineService extends RelatedEntityService<MachineItem, MachineInput> {
  /**
   * @param store - Acesso aos cadastros, com transação.
   */
  constructor(store: UnitOfWork) {
    super(MACHINE, store);
  }

  /**
   * Cria a máquina e o vínculo, tudo ou nada.
   *
   * @param input - Dados validados.
   * @returns Máquina criada.
   */
  async create({ values, collaboratorId = null }: MachineInput): Promise<MachineItem> {
    const created = await this.store.transaction(async (store) => {
      const record = await new EntityService(MACHINE, store).create(values);
      const pairs = collaboratorId === null ? [] : [{ collaborator: collaboratorId, machine: Number(record.id) }];
      await createLinks(store.machineLinks, pairs);
      return record;
    });
    return this.attachOne(created);
  }

  /**
   * Altera os campos informados e troca o vínculo, se enviado, tudo ou nada.
   *
   * @param id - Id da máquina.
   * @param input - Dados validados.
   * @returns Máquina atualizada.
   * @throws NotFoundError quando não existe ou foi removida.
   */
  async update(id: number, { values, collaboratorId }: MachineInput): Promise<MachineItem> {
    const updated = await this.store.transaction(async (store) => {
      const record = await new EntityService(MACHINE, store).update(id, values);
      if (collaboratorId === undefined) return record;
      const targets = collaboratorId === null ? [] : [{ collaborator: collaboratorId }];
      await replaceLinks(store.machineLinks, { machine: id }, targets);
      return record;
    });
    return this.attachOne(updated);
  }

  /**
   * Junta o colaborador vinculado e a situação do antivírus.
   *
   * O ano corrente é o de UTC, como no `timezone.now().year` do Django.
   *
   * @param records - Máquinas.
   * @returns Máquinas completas, na mesma ordem.
   */
  protected async attach(records: readonly FieldValues[]): Promise<MachineItem[]> {
    const ids = records.map(({ id }) => Number(id));
    const [owners, antivirus] = await Promise.all([
      this.store.owners.listByMachine(ids), this.store.entities(ANTIVIRUS).listByParent('machine', ids),
    ]);
    const currentYear = new Date().getUTCFullYear();
    const protectedIds = new Set(antivirus.filter(({ year }) => year === currentYear).map(({ machine }) => machine));
    return records.map((values) => ({
      values, owner: owners.get(Number(values.id)) ?? null, hasAntivirus: protectedIds.has(Number(values.id)),
    }));
  }
}
