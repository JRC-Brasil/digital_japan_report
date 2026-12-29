import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../../src/infrastructure/http/app.js';
import catalog from '../../fixtures/oracle-catalog.json' with { type: 'json' };
import { ScenarioRunner } from '../../oracle/runner.js';
import { SCENARIOS } from '../../oracle/scenarios.js';

/** Compara o healthcheck do Node com a resposta capturada do Django. */
describe('GET /healthz/', () => {
  let server: Server;

  /** Sobe a aplicação em uma porta livre, sem banco. */
  beforeAll(async () => {
    server = createApp().listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
  });

  /** Fecha a porta usada pelo teste. */
  afterAll(() => {
    server.close();
  });

  /** Status e corpo precisam ser os do catálogo do oráculo. */
  it('responde como o Django, sem autenticação nem banco', async () => {
    const scenario = SCENARIOS.find(({ name }) => name === 'healthz');
    const expected = catalog.responses.find(({ name }) => name === 'healthz');
    if (!scenario || !expected) throw new Error('Cenário "healthz" ausente do catálogo do oráculo.');
    const { port } = server.address() as AddressInfo;
    const actual = await new ScenarioRunner(`http://localhost:${port}`).run(scenario);
    expect(actual.status).toBe(expected.status);
    expect(actual.body).toEqual(expected.body);
    expect(actual.headers['content-type']).toMatch(/^application\/json/);
  });
});
