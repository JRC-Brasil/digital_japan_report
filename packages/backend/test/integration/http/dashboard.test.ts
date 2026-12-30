import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadSampleData, resetDatabase } from '../../helpers/test-database.js';
import { TestServer } from '../../helpers/test-server.js';

/** Portado de `core/tests/test_dashboard.py`. */
describe('GET /api/dashboard/stats/', () => {
  let server: TestServer;
  let token: string;

  /** Começa com o banco vazio e um usuário autenticado. */
  beforeAll(async () => {
    server = await TestServer.start();
    await resetDatabase(server.prisma);
    await server.createUser('ana', 'segredo1');
    token = (await server.login('ana', 'segredo1')).access;
  });
  /** Libera porta e conexão. */
  afterAll(() => server.stop());

  /** Banco vazio devolve zeros e lista vazia. */
  it('responde com o banco vazio', async () => {
    const { status, body } = await server.call('GET', '/api/dashboard/stats/', { token });
    expect(status).toBe(200);
    expect(body).toEqual({
      active_collaborators: 0, total_collaborators: 0, total_machines: 0, total_software: 0,
      pending_reports: 0, total_reports: 0, machines_without_encryption: [],
    });
  });

  /** Desligado não conta como ativo, e removido não conta em nada. */
  it('ignora desligados e removidos', async () => {
    await loadSampleData(server.prisma);
    const { prisma } = server;
    const plain = { cryptoDisk: false, cryptoUsb: false, cryptoMemoryCard: false, deletedAt: null };
    await prisma.collaborator.updateMany({ data: { status: true, fired: false, deletedAt: null } });
    await prisma.collaborator.update({ where: { id: 1 }, data: { fired: true } });
    await prisma.collaborator.update({ where: { id: 2 }, data: { status: false } });
    await prisma.collaborator.update({ where: { id: 3 }, data: { deletedAt: new Date() } });
    await prisma.machine.updateMany({ data: { ...plain, cryptoUsb: true } });
    await prisma.machine.update({ where: { id: 1 }, data: { ...plain, model: 'Z', hostname: 'PC-Z' } });
    await prisma.machine.update({ where: { id: 2 }, data: { ...plain, model: 'A', hostname: 'PC-A' } });
    await prisma.machine.update({ where: { id: 3 }, data: { ...plain, deletedAt: new Date() } });
    await prisma.software.update({ where: { id: 1 }, data: { deletedAt: new Date() } });
    await prisma.report.update({ where: { number: '08' }, data: { status: 'sent' } });
    expect((await server.call('GET', '/api/dashboard/stats/', { token })).body).toEqual({
      active_collaborators: 2, total_collaborators: 4, total_machines: 4, total_software: 4,
      pending_reports: 18, total_reports: 19, machines_without_encryption: ['PC-A', 'PC-Z'],
    });
  });
});
