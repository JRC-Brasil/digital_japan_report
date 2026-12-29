import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import catalog from '../../fixtures/oracle-catalog.json' with { type: 'json' };
import { loadTestConfig } from '../../helpers/test-database.js';
import { TestServer } from '../../helpers/test-server.js';
import { ScenarioRunner } from '../../oracle/runner.js';
import { SCENARIOS } from '../../oracle/scenarios.js';

/** Compara o healthcheck do Node com a resposta capturada do Django. */
describe('GET /healthz/', () => {
  let server: TestServer;

  /** Sobe a aplicação em uma porta livre, apontada para um banco inexistente. */
  beforeAll(async () => {
    server = await TestServer.start({ database: { ...loadTestConfig().database, name: 'banco_que_nao_existe' } });
  });

  /** Fecha a porta usada pelo teste. */
  afterAll(() => server.stop());

  /** Status e corpo precisam ser os do catálogo do oráculo. */
  it('responde como o Django, sem autenticação nem banco', async () => {
    const scenario = SCENARIOS.find(({ name }) => name === 'healthz');
    const expected = catalog.responses.find(({ name }) => name === 'healthz');
    if (!scenario || !expected) throw new Error('Cenário "healthz" ausente do catálogo do oráculo.');
    const actual = await new ScenarioRunner(server.baseUrl).run(scenario);
    expect(actual.status).toBe(expected.status);
    expect(actual.body).toEqual(expected.body);
    expect(actual.headers['content-type']).toMatch(/^application\/json/);
  });
});
