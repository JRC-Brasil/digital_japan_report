import { expect } from 'vitest';
import { loadSampleData, resetDatabase } from './test-database.js';
import type { JsonResponse, TestServer } from './test-server.js';

/** Corpo de uma requisição. */
export type Body = Readonly<Record<string, unknown>>;

/** Vínculo N:N como está no banco. */
export interface LinkRow {
  readonly target: number;
  readonly isActive: boolean;
}

/** Cria cadastros principais pela API, sempre com valores únicos. */
export class PrincipalFactory {
  private sequence = 0;

  private constructor(private readonly server: TestServer, private readonly token: string) {}

  /**
   * Prepara o banco com a fixture e um usuário autenticado.
   *
   * @param server - Backend de teste.
   * @returns Fábrica pronta para uso.
   */
  static async prepare(server: TestServer): Promise<PrincipalFactory> {
    await resetDatabase(server.prisma);
    await loadSampleData(server.prisma);
    await server.createUser('ana', 'segredo1');
    return new PrincipalFactory(server, (await server.login('ana', 'segredo1')).access);
  }

  /**
   * Envia uma requisição autenticada.
   *
   * @param method - Verbo HTTP.
   * @param path - Caminho da API.
   * @param body - Corpo da requisição.
   * @returns Resposta com o corpo interpretado.
   */
  call(method: string, path: string, body?: Body): Promise<JsonResponse> {
    return this.server.call(method, path, { token: this.token, body });
  }

  /**
   * Monta um colaborador válido.
   *
   * @param overrides - Campos trocados.
   * @returns Corpo da requisição.
   */
  collaborator(overrides: Body = {}): Body {
    this.sequence += 1;
    const name = `pessoa.${this.sequence}`;
    return { full_name: name, domain_user: name, date_hired: '2026-07-23', office: 'TI', ...overrides };
  }

  /**
   * Monta uma máquina válida.
   *
   * @param overrides - Campos trocados.
   * @returns Corpo da requisição.
   */
  machine(overrides: Body = {}): Body {
    this.sequence += 1;
    const tag = `T${this.sequence}`;
    return {
      model: 'Dell New', type: 'desktop', service_tag: tag, operacional_system: 'Windows 11', ram_memory: '16GB',
      disk_memory: '512GB', ip: tag, mac_address: tag, administrator: 'TI', cod_jdb: 'JDBN01', date_purchase: '2026-06-15',
      ...overrides,
    };
  }

  /**
   * Cria um registro e devolve o corpo da resposta.
   *
   * @param path - Rota da coleção.
   * @param body - Corpo da requisição.
   * @returns Registro criado.
   */
  async create(path: string, body: Body): Promise<Body & { id: number }> {
    const response = await this.call('POST', path, body);
    expect(response).toMatchObject({ status: 201 });
    return response.body as Body & { id: number };
  }

  /**
   * Lê as máquinas ligadas a um colaborador, inclusive vínculos removidos.
   *
   * @param collaborator - Id do colaborador.
   * @returns Vínculos na ordem de criação.
   */
  async readMachineLinks(collaborator: number): Promise<LinkRow[]> {
    const rows = await this.server.prisma.collaboratorMachine.findMany({
      where: { collaboratorId: BigInt(collaborator) }, orderBy: { id: 'asc' },
    });
    return rows.map(({ machineId, deletedAt }) => ({ target: Number(machineId), isActive: deletedAt === null }));
  }

  /**
   * Lê os softwares ligados a um colaborador, inclusive vínculos removidos.
   *
   * @param collaborator - Id do colaborador.
   * @returns Vínculos na ordem de criação.
   */
  async readSoftwareLinks(collaborator: number): Promise<LinkRow[]> {
    const rows = await this.server.prisma.collaboratorSoftware.findMany({
      where: { collaboratorId: BigInt(collaborator) }, orderBy: { id: 'asc' },
    });
    return rows.map(({ softwareId, deletedAt }) => ({ target: Number(softwareId), isActive: deletedAt === null }));
  }
}
