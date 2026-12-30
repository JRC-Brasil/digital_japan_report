import { afterEach, describe, expect, it, vi } from 'vitest';
import type { UnitOfWork } from '../../../src/application/ports/entities.js';
import { MachineService } from '../../../src/application/services/machine-service.js';

const ANY = { equals: {}, search: [] };

/**
 * Cria um acesso a dados com uma máquina e um registro de antivírus.
 *
 * @param year - Ano do registro de antivírus.
 * @returns Só as operações usadas pela leitura.
 */
function createStore(year: number): UnitOfWork {
  const entities = {
    find: async () => ({ id: 1 }),
    listByParent: async () => [{ machine: 1, year }],
  };
  return { entities: () => entities, owners: { listByMachine: async () => new Map() } } as unknown as UnitOfWork;
}

/** O ano corrente do antivírus é o de UTC, e não o de São Paulo. */
describe('ano do antivírus', () => {
  /** Devolve o relógio real. */
  afterEach(() => { vi.useRealTimers(); });

  /** Às 22h de 31/dez em São Paulo já é o ano seguinte em UTC. */
  it.each([[2026, false], [2027, true]])('registro de %i conta: %s', async (year, expected) => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-31T22:00:00-03:00') });
    expect((await new MachineService(createStore(year)).find(1, ANY)).hasAntivirus).toBe(expected);
  });
});
