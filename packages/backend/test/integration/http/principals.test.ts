import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildDatabaseUrl, type DatabaseConfig } from '../../../src/config.js';
import { PrincipalFactory, type Body } from '../../helpers/principals.js';
import { TestServer } from '../../helpers/test-server.js';

const LICENCE = { software_name: 'Suite', key: 'K', type_licence: 'oem', departament: 'TI' };

/** Contratos comuns aos três cadastros principais. */
describe('cadastros principais', () => {
  let server: TestServer;
  let api: PrincipalFactory;
  let queryCount = 0;

  /**
   * Cria um cliente que conta as consultas enviadas ao banco.
   *
   * @param database - Dados de conexão.
   * @returns Cliente Prisma.
   */
  function createCountingClient(database: DatabaseConfig): PrismaClient {
    const client = new PrismaClient({ datasourceUrl: buildDatabaseUrl(database), log: [{ emit: 'event', level: 'query' }] });
    client.$on('query', () => { queryCount += 1; });
    return client;
  }

  /** Sobe o backend com a fixture. */
  beforeAll(async () => {
    server = await TestServer.start({}, createCountingClient);
    api = await PrincipalFactory.prepare(server);
  });
  /** Libera porta e conexão. */
  afterAll(() => server.stop());

  /** Corpo com todas as datas de cada cadastro. */
  const DATED: ReadonlyArray<readonly [string, () => Body, Body]> = [
    ['/api/collaborators/', () => api.collaborator(), { date_hired: '2026-07-23', date_fired: '2026-08-01' }],
    ['/api/machines/', () => api.machine(), { date_purchase: '2026-06-15', date_sold_out: '2026-09-30' }],
    ['/api/software/', () => LICENCE, { last_purchase_date: '2026-01-10', expires_at: '2027-01-10' }],
  ];

  /** Reabrir e salvar não pode recuar a data em um dia, como já aconteceu. */
  it.each(DATED)('%s mantém as datas ao salvar de novo', async (path, build, dates) => {
    const body = { ...build(), ...dates };
    const { id } = await api.create(path, body);
    for (let round = 0; round < 3; round += 1) {
      const { body: current } = await api.call('GET', `${path}${id}/`);
      expect(current).toMatchObject(dates);
      const sent = Object.fromEntries(Object.keys(dates).map((name) => [name, current[name]]));
      expect((await api.call('PUT', `${path}${id}/`, { ...body, ...sent })).status).toBe(200);
    }
    expect((await api.call('GET', `${path}${id}/`)).body).toMatchObject(dates);
  });

  /** Sem token não há acesso. */
  it.each(['/api/', '/api/collaborators/', '/api/machines/', '/api/software/'])('%s exige autenticação', async (path) => {
    expect((await server.call('GET', path)).status).toBe(401);
  });

  /**
   * Conta as consultas de uma listagem.
   *
   * @param path - Rota com filtro.
   * @param expected - Total de registros esperado.
   * @returns Número de consultas.
   */
  async function countQueries(path: string, expected: number): Promise<number> {
    queryCount = 0;
    expect((await api.call('GET', path)).body.count).toBe(expected);
    return queryCount;
  }

  /** Mais colaboradores na página não geram mais consultas. */
  it('lista colaboradores sem N+1', async () => {
    /** Cria um colaborador com e-mail e celular. */
    const add = async (): Promise<void> => {
      const emails = [{ email: 'q@jrc.com', email_creation: '2026-03-10T12:00:00Z' }];
      const { id } = await api.create('/api/collaborators/', api.collaborator({ office: 'Contagem', emails }));
      await api.create('/api/cellphones/', { collaborator: id, model: 'P', operacional_system: 'A', phone_number: '1' });
    };
    await add();
    const one = await countQueries('/api/collaborators/?office=Contagem', 1);
    for (let index = 0; index < 4; index += 1) await add();
    expect(one).toBeGreaterThan(0);
    expect(await countQueries('/api/collaborators/?office=Contagem', 5)).toBe(one);
  });

  /** Mais máquinas na página não geram mais consultas. */
  it('lista máquinas sem N+1', async () => {
    /** Cria uma máquina com colaborador e antivírus. */
    const add = async (collaborator: number): Promise<void> => {
      const { id } = await api.create('/api/machines/', api.machine({ type: 'contagem', collaborator_id: collaborator }));
      await api.create('/api/antivirus/', { machine: id, year: 2026 });
    };
    await add(1);
    const one = await countQueries('/api/machines/?type=contagem', 1);
    for (const collaborator of [2, 3, 4, 5]) await add(collaborator);
    expect(one).toBeGreaterThan(0);
    expect(await countQueries('/api/machines/?type=contagem', 5)).toBe(one);
  });
});
