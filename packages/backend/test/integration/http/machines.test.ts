import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrincipalFactory } from '../../helpers/principals.js';
import { TestServer } from '../../helpers/test-server.js';

const PATH = '/api/machines/';

/** Regras gravadas no banco; formatos e erros ficam no teste de paridade. */
describe('máquinas', () => {
  let server: TestServer;
  let api: PrincipalFactory;

  /** Sobe o backend com a fixture. */
  beforeAll(async () => {
    server = await TestServer.start();
    api = await PrincipalFactory.prepare(server);
  });
  /** Libera porta e conexão. */
  afterAll(() => server.stop());

  /**
   * Lê os vínculos de uma máquina, inclusive removidos.
   *
   * @param machine - Id da máquina.
   * @returns Colaborador e situação de cada vínculo, na ordem de criação.
   */
  async function readLinks(machine: number): Promise<Array<{ collaborator: number; isActive: boolean }>> {
    const rows = await server.prisma.collaboratorMachine.findMany({ where: { machineId: machine }, orderBy: { id: 'asc' } });
    return rows.map(({ collaboratorId, deletedAt }) => ({ collaborator: Number(collaboratorId), isActive: deletedAt === null }));
  }

  /** Trocar, tirar e devolver o colaborador nunca duplica o par. */
  it('troca, remove e restaura o colaborador', async () => {
    const { id } = await api.create(PATH, api.machine({ collaborator_id: 1 }));
    await api.call('PATCH', `${PATH}${id}/`, { collaborator_id: 2 });
    expect(await readLinks(id)).toEqual([{ collaborator: 1, isActive: false }, { collaborator: 2, isActive: true }]);
    await api.call('PATCH', `${PATH}${id}/`, { collaborator_id: null });
    expect((await api.call('GET', `${PATH}${id}/`)).body).toMatchObject({ collaborator_id: null, collaborator_name: null });
    await api.call('PATCH', `${PATH}${id}/`, { collaborator_id: 1 });
    expect(await readLinks(id)).toEqual([{ collaborator: 1, isActive: true }, { collaborator: 2, isActive: false }]);
    expect((await api.call('GET', `${PATH}${id}/`)).body).toMatchObject({ collaborator_id: 1, collaborator_name: 'Carlos Tanaka' });
  });

  /** Sem `collaborator_id`, o vínculo fica como está; na criação, não existe. */
  it('mantém o vínculo quando o campo não é enviado', async () => {
    const linked = await api.create(PATH, api.machine({ collaborator_id: 1 }));
    const free = await api.create(PATH, api.machine());
    await api.call('PATCH', `${PATH}${linked.id}/`, { hostname: 'PC-RENAMED' });
    expect(await readLinks(linked.id)).toEqual([{ collaborator: 1, isActive: true }]);
    expect(await readLinks(free.id)).toEqual([]);
  });

  /** Colaborador desligado, mas não removido, continua podendo ter máquina. */
  it('aceita colaborador desligado', async () => {
    const { id } = await api.create(PATH, api.machine({ collaborator_id: 5 }));
    expect(await readLinks(id)).toEqual([{ collaborator: 5, isActive: true }]);
  });

  /** Reativar um vínculo não muda a data de alteração dele. */
  it('restaura sem alterar updated_at do vínculo', async () => {
    const { id } = await api.create(PATH, api.machine({ collaborator_id: 1 }));
    /** Lê a data de alteração do vínculo. */
    const read = async (): Promise<unknown> => (
      (await server.prisma.collaboratorMachine.findFirstOrThrow({ where: { machineId: id } })).updatedAt
    );
    const before = await read();
    await api.call('PATCH', `${PATH}${id}/`, { collaborator_id: null });
    await api.call('PATCH', `${PATH}${id}/`, { collaborator_id: 1 });
    expect(await read()).toEqual(before);
  });

  /** Só o registro de antivírus do ano corrente conta. */
  it('calcula o antivírus pelo ano corrente', async () => {
    const year = new Date().getUTCFullYear();
    const { id, service_tag: tag } = await api.create(PATH, api.machine());
    /** Lê o campo calculado na listagem. */
    const read = async (): Promise<unknown> => (await api.call('GET', `${PATH}?search=${String(tag)}`)).body.results;
    await api.create('/api/antivirus/', { machine: id, year: year - 1 });
    expect(await read()).toMatchObject([{ antivirus: false }]);
    await api.create('/api/antivirus/', { machine: id, year });
    expect(await read()).toMatchObject([{ antivirus: true }]);
  });

  /** A linha removida continua no banco. */
  it('remove por soft delete', async () => {
    const { id } = await api.create(PATH, api.machine());
    expect((await api.call('DELETE', `${PATH}${id}/`)).status).toBe(204);
    expect((await api.call('GET', `${PATH}${id}/`)).status).toBe(404);
    expect((await server.prisma.machine.findUniqueOrThrow({ where: { id } })).deletedAt).not.toBeNull();
  });
});
