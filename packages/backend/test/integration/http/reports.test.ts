import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase } from '../../helpers/test-database.js';
import { TestServer } from '../../helpers/test-server.js';

/** Portado de `reports/tests.py`; erros e formatos ficam no teste de paridade. */
describe('relatórios', () => {
  let server: TestServer;
  let token: string;

  /** Sobe o backend uma vez. */
  beforeAll(async () => { server = await TestServer.start(); });
  /** Libera porta e conexão. */
  afterAll(() => server.stop());
  /** Começa cada teste autenticado e sem relatórios. */
  beforeEach(async () => {
    await resetDatabase(server.prisma);
    await server.createUser('ana', 'segredo1');
    token = (await server.login('ana', 'segredo1')).access;
  });

  /**
   * Cria relatórios com números sequenciais.
   *
   * @param quantity - Quantidade a criar.
   */
  async function createReports(quantity: number): Promise<void> {
    const numbers = Array.from({ length: quantity }, (_, index) => String(index + 1).padStart(2, '0'));
    await server.prisma.report.createMany({
      data: numbers.map((number) => (
        { number, name: `Relatorio ${number}`, nameJp: `レポート ${number}`, category: 'Teste', status: 'pending' }
      )),
    });
  }

  /** A lista traz o envelope e os campos do contrato. */
  it('lista os 19 relatórios', async () => {
    await createReports(19);
    const { status, body } = await server.call('GET', '/api/reports/', { token });
    const results = body.results as Record<string, unknown>[];
    expect({ status, count: body.count, size: results.length }).toEqual({ status: 200, count: 19, size: 19 });
    expect(results[0]).toEqual({
      id: 1, number: '01', name: 'Relatorio 01', name_jp: 'レポート 01', category: 'Teste', last_generated: null, status: 'pending',
    });
    expect(results.at(-1)?.number).toBe('19');
  });

  /** Acima de 20 itens, a lista quebra em páginas. */
  it('pagina de 20 em 20', async () => {
    await createReports(21);
    const first = (await server.call('GET', '/api/reports/', { token })).body;
    expect(first).toMatchObject({ count: 21, next: `${server.baseUrl}/api/reports/?page=2`, previous: null });
    expect(first.results).toHaveLength(20);
    const second = (await server.call('GET', '/api/reports/?page=2', { token })).body;
    expect(second).toMatchObject({ next: null, previous: `${server.baseUrl}/api/reports/`, results: [{ number: '21' }] });
  });

  /** A geração grava status e data, e a lista mostra o mesmo instante. */
  it('marca o relatório como gerado', async () => {
    await createReports(1);
    const { status, body } = await server.call('POST', '/api/reports/01/generate/', { token });
    const saved = await server.prisma.report.findUniqueOrThrow({ where: { number: '01' } });
    expect({ status, state: body.status, saved: saved.status }).toEqual({ status: 200, state: 'generated', saved: 'generated' });
    expect(new Date(String(body.last_generated))).toEqual(saved.lastGenerated);
    expect(Math.abs(Date.now() - saved.lastGenerated!.getTime())).toBeLessThan(60_000);
  });

  /** Data gravada pelo Django sai sem perder os microssegundos. */
  it('devolve os microssegundos gravados pelo Django', async () => {
    await createReports(1);
    await server.prisma.$executeRaw`UPDATE reports_report SET last_generated = '2026-12-29T18:06:09.059297Z'`;
    const { body } = await server.call('GET', '/api/reports/', { token });
    expect(body.results).toMatchObject([{ last_generated: '2026-12-29T15:06:09.059297-03:00' }]);
  });
});
