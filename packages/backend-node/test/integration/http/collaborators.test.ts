import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrincipalFactory } from '../../helpers/principals.js';
import { TestServer } from '../../helpers/test-server.js';

const PATH = '/api/collaborators/';
const EMAIL = { email: 'relation@jrc.com', email_creation: '2026-03-10T12:00:00Z' };

/** Regras gravadas no banco; formatos e erros ficam no teste de paridade. */
describe('colaboradores', () => {
  let server: TestServer;
  let api: PrincipalFactory;

  /** Sobe o backend com a fixture. */
  beforeAll(async () => {
    server = await TestServer.start();
    api = await PrincipalFactory.prepare(server);
  });
  /** Libera porta e conexão. */
  afterAll(() => server.stop());

  /** POST grava tudo; PUT troca os vínculos e ignora e-mails. */
  it('cria e substitui as relações', async () => {
    const body = api.collaborator({ emails: [EMAIL], software_ids: [1, 2], machine_ids: [1] });
    const { id } = await api.create(PATH, body);
    const updated = await api.call('PUT', `${PATH}${id}/`, {
      ...body, emails: [{ ...EMAIL, email: 'ignored@jrc.com' }], software_ids: [2, 3], machine_ids: [],
    });
    expect(updated).toMatchObject({ status: 200, body: { emails: [{ email: EMAIL.email }] } });
    expect(await api.readSoftwareLinks(id)).toEqual([
      { target: 1, isActive: false }, { target: 2, isActive: true }, { target: 3, isActive: true },
    ]);
    expect(await api.readMachineLinks(id)).toEqual([{ target: 1, isActive: false }]);
  });

  /** Sem as listas, a alteração não mexe nos vínculos. */
  it('mantém os vínculos quando as listas não são enviadas', async () => {
    const body = api.collaborator();
    const { id } = await api.create(PATH, { ...body, software_ids: [1], machine_ids: [2] });
    expect((await api.call('PUT', `${PATH}${id}/`, { ...body, office: 'RH' })).body.office).toBe('RH');
    expect(await api.readSoftwareLinks(id)).toEqual([{ target: 1, isActive: true }]);
    expect(await api.readMachineLinks(id)).toEqual([{ target: 2, isActive: true }]);
  });

  /** Falha em um vínculo desfaz o colaborador e o e-mail já gravados. */
  it('desfaz a criação inteira quando um vínculo falha', async () => {
    const body = api.collaborator({ emails: [{ ...EMAIL, email: 'atomic@jrc.com' }], software_ids: [9999] });
    const response = await api.call('POST', PATH, body);
    expect(response).toMatchObject({ status: 500, body: { detail: 'Erro interno do servidor.' } });
    expect(await server.prisma.collaborator.count({ where: { domainUser: String(body.domain_user) } })).toBe(0);
    expect(await server.prisma.email.count({ where: { email: 'atomic@jrc.com' } })).toBe(0);
  });

  /** Falha em um vínculo mantém campos e vínculos anteriores. */
  it('desfaz a alteração inteira quando um vínculo falha', async () => {
    const { id } = await api.create(PATH, api.collaborator({ software_ids: [1] }));
    const response = await api.call('PATCH', `${PATH}${id}/`, { office: 'RH', software_ids: [2, 9999] });
    expect(response.status).toBe(500);
    expect((await api.call('GET', `${PATH}${id}/`)).body.office).toBe('TI');
    expect(await api.readSoftwareLinks(id)).toEqual([{ target: 1, isActive: true }]);
  });

  /** Desligado fica inativo na criação e não volta só com `status`. */
  it('mantém desligado sempre inativo', async () => {
    const { id } = await api.create(PATH, api.collaborator({ status: true, fired: true }));
    await api.call('PATCH', `${PATH}${id}/`, { status: true });
    const row = await server.prisma.collaborator.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({ fired: true, status: false });
  });

  /** A remoção é lógica, não toca no que pertence ao colaborador e não libera os nomes. */
  it('remove sem apagar dependentes nem liberar campos únicos', async () => {
    const body = api.collaborator({ emails: [EMAIL], machine_ids: [1] });
    const { id } = await api.create(PATH, body);
    expect((await api.call('DELETE', `${PATH}${id}/`)).status).toBe(204);
    const row = await server.prisma.collaborator.findUniqueOrThrow({ where: { id } });
    expect(row.deletedAt).not.toBeNull();
    expect(await server.prisma.email.count({ where: { collaboratorId: id, deletedAt: null } })).toBe(1);
    expect(await api.readMachineLinks(id)).toEqual([{ target: 1, isActive: true }]);
    expect((await api.call('POST', PATH, api.collaborator({ full_name: body.full_name }))).status).toBe(500);
  });

  /** Acesso, celular e e-mail removidos deixam de contar na listagem. */
  it('ignora dependentes removidos na listagem', async () => {
    const { id, domain_user: user } = await api.create(PATH, api.collaborator({ emails: [EMAIL] }));
    const access = await api.create('/api/server-access/', { collaborator: id });
    /** Lê o colaborador na listagem. */
    const read = async (): Promise<unknown> => (await api.call('GET', `${PATH}?search=${String(user)}`)).body.results;
    expect(await read()).toMatchObject([{ has_server_access: true, has_erp_access: false, email: EMAIL.email }]);
    await api.call('DELETE', `/api/server-access/${access.id}/`);
    await server.prisma.email.updateMany({ where: { collaboratorId: id }, data: { deletedAt: new Date() } });
    expect(await read()).toMatchObject([{ has_server_access: false, email: null }]);
  });

  /** Páginas de 20 itens com os links corretos. */
  it('pagina de 20 em 20', async () => {
    for (let index = 0; index < 25; index += 1) await api.create(PATH, api.collaborator({ office: 'Paginado' }));
    const first = await api.call('GET', `${PATH}?office=Paginado`);
    const second = await api.call('GET', `${PATH}?office=Paginado&page=2`);
    expect(first.body).toMatchObject({ count: 25, previous: null, next: expect.stringContaining('page=2') as string });
    expect(first.body.results).toHaveLength(20);
    expect(second.body).toMatchObject({ next: null });
    expect(second.body.results).toHaveLength(5);
  });
});
