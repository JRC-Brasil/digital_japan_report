import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import catalog from '../../fixtures/oracle-catalog.json' with { type: 'json' };
import { loadFixture, resetDatabase } from '../../helpers/test-database.js';
import { TestServer } from '../../helpers/test-server.js';
import { ScenarioRunner, type Observation } from '../../oracle/runner.js';
import { SCENARIOS } from '../../oracle/scenarios.js';

/** Rotas já migradas. Cada fatia amplia esta lista até cobrir o catálogo todo. */
const MIGRATED = ['/healthz', '/api/auth', '/api/dashboard', '/api/reports', '/api/nao-existe/', '/rota-inexistente/'];
const scenarios = SCENARIOS.filter(({ path }) => MIGRATED.some((prefix) => path.startsWith(prefix)));

/**
 * Prepara a resposta para comparação.
 *
 * Onde o Django devolve uma página HTML ou texto de depuração, o Node devolve
 * JSON (Q7 e Q22); nesses casos não são comparados o corpo, o Content-Type e o
 * Vary, que na página de depuração cita Cookie.
 *
 * @param observation - Resposta observada.
 * @param hasJsonBody - Se a resposta do Django é JSON.
 * @returns Partes que precisam ser iguais.
 */
function comparable({ status, headers, body }: Observation, hasJsonBody: boolean): object {
  if (hasJsonBody) return { status, headers, body };
  const rest = Object.entries(headers).filter(([name]) => name !== 'content-type' && name !== 'vary');
  return { status, headers: Object.fromEntries(rest) };
}

/** Repete contra o Node os cenários gravados do Django, na mesma ordem. */
describe('paridade com o catálogo do Django', () => {
  let server: TestServer;
  let runner: ScenarioRunner;

  /** Parte do mesmo estado do oráculo: a fixture e um único superusuário. */
  beforeAll(async () => {
    server = await TestServer.start();
    await resetDatabase(server.prisma);
    await loadFixture(server.prisma);
    await server.createUser('admin', 'admin123', { isStaff: true, email: 'admin@jrc.com' });
    runner = new ScenarioRunner(server.baseUrl);
    await runner.prepare();
  });

  /** Libera porta e conexão. */
  afterAll(() => server.stop());

  /** Status, headers e corpo precisam ser iguais aos do Django. */
  it.each(scenarios)('$method $path: $name', async (scenario) => {
    const expected = catalog.responses.find(({ name }) => name === scenario.name) as Observation | undefined;
    if (!expected) throw new Error(`Cenário "${scenario.name}" ausente do catálogo. Rode npm run oracle:capture.`);
    const actual = await runner.run(scenario);
    const hasJsonBody = typeof expected.body !== 'string';
    expect(comparable(actual, hasJsonBody)).toEqual(comparable(expected, hasJsonBody));
  });
});
