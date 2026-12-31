import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadSampleData, resetDatabase } from '../../helpers/test-database.js';
import { TestServer } from '../../helpers/test-server.js';

const INSTANT = '2026-03-10T12:00:00Z';

/** Cadastro dependente com um corpo válido, uma alteração e um filtro. */
interface DependentCase {
  readonly path: string;
  readonly table: string;
  readonly body: Readonly<Record<string, unknown>>;
  readonly change: Readonly<Record<string, unknown>>;
  /** Mesmo campo com o valor do corpo e com outro valor. */
  readonly filter: { readonly name: string; readonly match: unknown; readonly other: unknown };
}

/** Portado de `DEPENDENT_SPECS`, em `core/tests/test_dependent_entities.py`. */
const DEPENDENTS: readonly DependentCase[] = [
  {
    path: '/api/emails/', table: 'core_email', change: { remark: 'novo' },
    body: { collaborator: 1, email: 'test.user@jrc.com', email_creation: INSTANT },
    filter: { name: 'collaborator', match: 1, other: 2 },
  },
  {
    path: '/api/cellphones/', table: 'core_cellphone', change: { model: 'Pixel 8' },
    body: { collaborator: 1, model: 'iPhone', operacional_system: 'iOS', phone_number: '11999990000' },
    filter: { name: 'collaborator', match: 1, other: 2 },
  },
  {
    path: '/api/wifi/', table: 'core_wifi', change: { wifi_name: 'JRC-Updated' },
    body: { collaborator: 1, wifi_name: 'JRC-Corp', protection: 'WPA3', year: 2026 },
    filter: { name: 'year', match: 2026, other: 2027 },
  },
  {
    path: '/api/antivirus/', table: 'core_antivirus', change: { february_check: true },
    body: { machine: 1, year: 2026 }, filter: { name: 'machine', match: 1, other: 2 },
  },
  {
    path: '/api/servers/', table: 'core_server', change: { have_backup: false },
    body: { machine: 1, have_backup: true, backup_date: INSTANT }, filter: { name: 'have_backup', match: true, other: false },
  },
  {
    path: '/api/server-access/', table: 'core_serveraccess', change: { level02: true },
    body: { collaborator: 1, level01: true }, filter: { name: 'collaborator', match: 1, other: 2 },
  },
  {
    path: '/api/erp-access/', table: 'core_servererpaccess', change: { service: false },
    body: { collaborator: 1, service: true }, filter: { name: 'collaborator', match: 1, other: 2 },
  },
  {
    path: '/api/data-destroyed/', table: 'core_datadestroyed', change: { i_can_destroy_data: false },
    body: { machine: 1, when_data_is_destroyed: INSTANT, i_can_destroy_data: true },
    filter: { name: 'machine', match: 1, other: 2 },
  },
  {
    path: '/api/pen-drives/', table: 'core_pendrive', change: { have_virus: true },
    body: { collaborator: 1, checked_date: INSTANT }, filter: { name: 'have_virus', match: false, other: true },
  },
];

/** Contrato dos nove cadastros; erros e formatos ficam no teste de paridade. */
describe('cadastros dependentes', () => {
  let server: TestServer;
  let token: string;

  /** Sobe o backend uma vez, com a fixture e um usuário autenticado. */
  beforeAll(async () => {
    server = await TestServer.start();
    await resetDatabase(server.prisma);
    await loadSampleData(server.prisma);
    await server.createUser('ana', 'segredo1');
    token = (await server.login('ana', 'segredo1')).access;
  });
  /** Libera porta e conexão. */
  afterAll(() => server.stop());
  /** Começa cada teste sem nenhum registro dependente. */
  beforeEach(async () => {
    await server.prisma.$executeRawUnsafe(`TRUNCATE ${DEPENDENTS.map(({ table }) => table).join(', ')}`);
  });

  /**
   * Cria um registro pela API.
   *
   * @param path - Rota do cadastro.
   * @param body - Corpo da requisição.
   * @returns Registro criado.
   */
  async function create(path: string, body: object): Promise<Record<string, unknown>> {
    const response = await server.call('POST', path, { token, body });
    expect(response.status).toBe(201);
    return response.body;
  }

  /**
   * Lê uma linha direto do banco, inclusive removida.
   *
   * @param table - Tabela do cadastro.
   * @param id - Id do registro.
   * @returns Linha com os nomes de coluna.
   */
  async function readRow(table: string, id: unknown): Promise<Record<string, unknown>> {
    const query = `SELECT to_jsonb(t) AS row FROM ${table} t WHERE id = $1`;
    const [found] = await server.prisma.$queryRawUnsafe<{ row: Record<string, unknown> }[]>(query, BigInt(Number(id)));
    if (!found) throw new Error(`Linha ${String(id)} ausente em ${table}; esperada 1 linha.`);
    return found.row;
  }

  /** O mesmo contrato vale para todos. */
  describe.each(DEPENDENTS)('$path', ({ path, table, body, change, filter }) => {
    /** O registro criado aparece igual na lista e no detalhe. */
    it('cria, lista e detalha', async () => {
      const created = await create(path, body);
      const list = await server.call('GET', path, { token });
      const detail = await server.call('GET', `${path}${String(created.id)}/`, { token });
      expect(list.body).toEqual({ count: 1, next: null, previous: null, results: [created] });
      expect(detail.body).toEqual(created);
      expect((await readRow(table, created.id)).deleted_at).toBeNull();
    });

    /** PUT e PATCH gravam no banco e mantêm os demais campos. */
    it.each(['PUT', 'PATCH'])('altera por %s', async (method) => {
      const created = await create(path, body);
      const sent = method === 'PUT' ? { ...body, ...change } : change;
      const response = await server.call(method, `${path}${String(created.id)}/`, { token, body: sent });
      const { updated_at: updatedAt, ...rest } = response.body;
      const { updated_at: createdAt, ...original } = created;
      expect(rest).toEqual({ ...original, ...change });
      expect(Date.parse(String(updatedAt))).toBeGreaterThanOrEqual(Date.parse(String(createdAt)));
      expect(await readRow(table, created.id)).toMatchObject(change);
    });

    /** A linha removida continua no banco e só `deleted_at` muda. */
    it('remove por soft delete', async () => {
      const { id } = await create(path, body);
      const before = await readRow(table, id);
      const response = await fetch(`${server.baseUrl}${path}${String(id)}/`, {
        method: 'DELETE', headers: { Authorization: `Bearer ${token}` },
      });
      expect({ status: response.status, body: await response.text() }).toEqual({ status: 204, body: '' });
      expect(await readRow(table, id)).toEqual({ ...before, deleted_at: expect.any(String) as string });
      expect((await server.call('GET', `${path}${String(id)}/`, { token })).status).toBe(404);
      expect((await server.call('GET', path, { token })).body.count).toBe(0);
    });

    /** O filtro deixa de fora o registro com outro valor. */
    it('filtra', async () => {
      const { id } = await create(path, body);
      await create(path, { ...body, [filter.name]: filter.other });
      const response = await server.call('GET', `${path}?${filter.name}=${String(filter.match)}`, { token });
      expect(response.body).toMatchObject({ count: 1, results: [{ id }] });
    });

    /** Sem token não há acesso. */
    it('exige autenticação', async () => {
      expect((await server.call('GET', path)).status).toBe(401);
    });
  });

  /** Vínculo removido é recusado em registro novo, mas os antigos continuam. */
  it('trata colaborador removido', async () => {
    const [{ path, body: sample }] = DEPENDENTS as [DependentCase];
    const body = { ...sample, collaborator: 3 };
    await create(path, body);
    await server.prisma.collaborator.update({ where: { id: 3 }, data: { deletedAt: new Date() } });
    const refused = await server.call('POST', path, { token, body });
    expect(refused).toMatchObject({ status: 400, body: { collaborator: ['Pk inválido "3" - objeto não existe.'] } });
    expect((await server.call('GET', path, { token })).body.count).toBe(1);
  });

  /** Duas páginas sem repetir nem perder registro. */
  it('pagina de 20 em 20', async () => {
    const [{ path, body }] = DEPENDENTS as [DependentCase];
    for (let index = 0; index < 21; index += 1) await create(path, { ...body, email: `${String(index).padStart(2, '0')}@jrc.com` });
    const pages = await Promise.all([1, 2].map((page) => server.call('GET', `${path}?page=${page}`, { token })));
    const ids = pages.flatMap(({ body: page }) => (page.results as { id: number }[]).map(({ id }) => id));
    expect({ first: (pages[0]?.body.results as unknown[]).length, unique: new Set(ids).size }).toEqual({ first: 20, unique: 21 });
  });
});
