import type { Prisma, PrismaClient } from '@prisma/client';
import type { EntityRepository, EntityStore, UnitOfWork } from '../../application/ports/entities.js';
import type { EntityDefinition } from '../../domain/core/entity.js';
import { PrismaEntityRepository } from './prisma-entity-repository.js';
import { PrismaLinkRepository } from './prisma-link-repository.js';
import { PrismaOwnerRepository } from './prisma-owner-repository.js';
import { PrismaParentRepository } from './prisma-parent-repository.js';

/** Tempo máximo de uma transação. O padrão do Prisma, 5 s, cortaria listas longas de vínculos. */
const TRANSACTION_TIMEOUT_MS = 30_000;

/** Repositórios que usam a mesma conexão ou transação. */
class PrismaEntityStore implements EntityStore {
  readonly parents: PrismaParentRepository;
  readonly owners: PrismaOwnerRepository;
  readonly machineLinks: PrismaLinkRepository;
  readonly softwareLinks: PrismaLinkRepository;

  /**
   * @param client - Cliente ou transação do Prisma.
   */
  constructor(private readonly client: Prisma.TransactionClient) {
    this.parents = new PrismaParentRepository(client);
    this.owners = new PrismaOwnerRepository(client);
    this.machineLinks = new PrismaLinkRepository(client, 'collaboratorMachine');
    this.softwareLinks = new PrismaLinkRepository(client, 'collaboratorSoftware');
  }

  /**
   * Abre o repositório de um cadastro.
   *
   * @param definition - Cadastro.
   * @returns Repositório do cadastro.
   */
  entities(definition: EntityDefinition): EntityRepository {
    return new PrismaEntityRepository(this.client, definition);
  }
}

/** Repositórios fora de transação, com a opção de agrupar escritas em uma. */
export class PrismaUnitOfWork extends PrismaEntityStore implements UnitOfWork {
  /**
   * @param prisma - Cliente Prisma.
   */
  constructor(private readonly prisma: PrismaClient) {
    super(prisma);
  }

  /**
   * Executa as escritas em uma transação, desfeita por qualquer erro.
   *
   * @param work - Escritas, feitas só pelos repositórios recebidos.
   * @returns Resultado de `work`, depois de gravado.
   */
  transaction<T>(work: (store: EntityStore) => Promise<T>): Promise<T> {
    return this.prisma.$transaction((client) => work(new PrismaEntityStore(client)), { timeout: TRANSACTION_TIMEOUT_MS });
  }
}
