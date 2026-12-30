import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import catalog from '../../fixtures/oracle-catalog.json' with { type: 'json' };
import { loadSampleData, resetDatabase } from '../../helpers/test-database.js';
import { TestServer } from '../../helpers/test-server.js';
import { ScenarioRunner, type Observation } from '../../oracle/runner.js';
import { SCENARIOS } from '../../oracle/scenarios.js';

/**
 * Relógio dos testes. O ano é o da captura, porque o antivírus da máquina depende
 * dele, e o milissegundo não é zero, porque a fração zerada some do texto.
 */
const CAPTURE_TIME = Date.UTC(2026, 11, 30, 12, 0, 0, 123);

/**
 * Prepara a resposta para comparação.
 *
 * Onde o Django devolve uma página HTML ou texto de depuração, o Node devolve
 * JSON (Q7 e Q22), e em OPTIONS ele não descreve os campos; nesses casos não são comparados o corpo, o Content-Type e o
 * Vary, que na página de depuração cita Cookie.
 *
 * @param observation - Resposta observada.
 * @param hasSameBody - Se o corpo faz parte do contrato.
 * @returns Partes que precisam ser iguais.
 */
function comparable({ status, headers, body }: Observation, hasSameBody: boolean): object {
  if (hasSameBody) return { status, headers, body };
  const rest = Object.entries(headers).filter(([name]) => name !== 'content-type' && name !== 'vary');
  return { status, headers: Object.fromEntries(rest) };
}

/** Repete contra o Node os cenários gravados do Django, na mesma ordem. */
describe('paridade com o catálogo do Django', () => {
  let server: TestServer;
  let runner: ScenarioRunner;

  /** Parte do mesmo estado do oráculo: a fixture e um único superusuário. */
  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: CAPTURE_TIME });
    server = await TestServer.start();
    await resetDatabase(server.prisma);
    await loadSampleData(server.prisma);
    await server.createUser('admin', 'admin123', { isStaff: true, email: 'admin@jrc.com' });
    runner = new ScenarioRunner(server.baseUrl);
    await runner.prepare();
  });

  /** Libera porta e conexão. */
  afterAll(async () => {
    vi.useRealTimers();
    await server.stop();
  });

  /** Status, headers e corpo precisam ser iguais aos do Django. */
  it.each(SCENARIOS)('$method $path: $name', async (scenario) => {
    const expected = catalog.responses.find(({ name }) => name === scenario.name) as Observation | undefined;
    if (!expected) throw new Error(`Cenário "${scenario.name}" ausente do catálogo. Rode npm run oracle:capture.`);
    const actual = await runner.run(scenario);
    const hasSameBody = typeof expected.body !== 'string' && scenario.method !== 'OPTIONS';
    expect(comparable(actual, hasSameBody)).toEqual(comparable(expected, hasSameBody));
  });
});
