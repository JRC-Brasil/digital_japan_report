import { CELLPHONE, EMAIL, SERVER_ACCESS, SERVER_ERP_ACCESS } from '../../domain/core/dependents.js';
import type { FieldValues } from '../../domain/core/entity.js';
import { COLLABORATOR } from '../../domain/core/principals.js';
import type { UnitOfWork } from '../ports/entities.js';
import { EntityService } from './entity-service.js';
import { createLinks, replaceLinks } from './links.js';
import { RelatedEntityService } from './related-entity-service.js';

const ANY = { equals: {}, search: [] };

/** Colaborador com o que pertence a ele. */
export interface CollaboratorItem {
  readonly values: FieldValues;
  readonly emails: readonly FieldValues[];
  readonly cellphones: readonly FieldValues[];
  readonly hasServerAccess: boolean;
  readonly hasErpAccess: boolean;
}

/** Dados para gravar um colaborador. */
export interface CollaboratorInput {
  readonly values: FieldValues;
  /** Só vale na criação; a alteração ignora. */
  readonly emails?: readonly FieldValues[] | undefined;
  /** Softwares vinculados. Sem a lista, a alteração mantém os vínculos. */
  readonly softwareIds?: readonly number[] | undefined;
  /** Máquinas vinculadas. Sem a lista, a alteração mantém os vínculos. */
  readonly machineIds?: readonly number[] | undefined;
}

/**
 * Garante que colaborador desligado fique inativo.
 *
 * @param values - Campos a gravar.
 * @param wasFired - Se já estava desligado; vale quando `fired` não foi enviado.
 * @returns Campos, com `status` falso para desligado.
 */
function deactivateFired(values: FieldValues, wasFired: boolean): FieldValues {
  return values.fired ?? wasFired ? { ...values, status: false } : values;
}

/** Colaboradores com e-mails, celulares, acessos e vínculos N:N. */
export class CollaboratorService extends RelatedEntityService<CollaboratorItem, CollaboratorInput> {
  /**
   * @param store - Acesso aos cadastros, com transação.
   */
  constructor(store: UnitOfWork) {
    super(COLLABORATOR, store);
  }

  /**
   * Cria o colaborador, os e-mails e os vínculos, tudo ou nada.
   *
   * @param input - Dados validados.
   * @returns Colaborador criado.
   */
  async create({ values, emails = [], softwareIds = [], machineIds = [] }: CollaboratorInput): Promise<CollaboratorItem> {
    const created = await this.store.transaction(async (store) => {
      const record = await new EntityService(COLLABORATOR, store).create(deactivateFired(values, false));
      const collaborator = Number(record.id);
      const emailService = new EntityService(EMAIL, store);
      for (const email of emails) await emailService.create({ ...email, collaborator });
      await createLinks(store.softwareLinks, softwareIds.map((software) => ({ collaborator, software })));
      await createLinks(store.machineLinks, machineIds.map((machine) => ({ collaborator, machine })));
      return record;
    });
    return this.attachOne(created);
  }

  /**
   * Altera os campos informados e troca os vínculos das listas enviadas, tudo ou nada.
   *
   * @param id - Id do colaborador.
   * @param input - Dados validados.
   * @returns Colaborador atualizado.
   * @throws NotFoundError quando não existe ou foi removido.
   */
  async update(id: number, { values, softwareIds, machineIds }: CollaboratorInput): Promise<CollaboratorItem> {
    const owner = { collaborator: id };
    const updated = await this.store.transaction(async (store) => {
      const service = new EntityService(COLLABORATOR, store);
      const { fired } = await service.find(id, ANY);
      const record = await service.update(id, deactivateFired(values, fired === true));
      if (softwareIds) await replaceLinks(store.softwareLinks, owner, softwareIds.map((software) => ({ software })));
      if (machineIds) await replaceLinks(store.machineLinks, owner, machineIds.map((machine) => ({ machine })));
      return record;
    });
    return this.attachOne(updated);
  }

  /**
   * Junta e-mails, celulares e acessos não removidos.
   *
   * @param records - Colaboradores.
   * @returns Colaboradores completos, na mesma ordem.
   */
  protected async attach(records: readonly FieldValues[]): Promise<CollaboratorItem[]> {
    const ids = records.map(({ id }) => Number(id));
    const [emails = [], cellphones = [], serverAccesses = [], erpAccesses = []] = await Promise.all(
      [EMAIL, CELLPHONE, SERVER_ACCESS, SERVER_ERP_ACCESS]
        .map((definition) => this.store.entities(definition).listByParent('collaborator', ids)),
    );
    return records.map((values) => {
      /** Informa se o registro pertence a este colaborador. */
      const isOwned = ({ collaborator }: FieldValues): boolean => collaborator === values.id;
      return {
        values,
        emails: emails.filter(isOwned),
        cellphones: cellphones.filter(isOwned),
        hasServerAccess: serverAccesses.some(isOwned),
        hasErpAccess: erpAccesses.some(isOwned),
      };
    });
  }
}
