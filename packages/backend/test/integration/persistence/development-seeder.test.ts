import type { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DjangoPasswordHasher } from '../../../src/infrastructure/auth/django-password-hasher.js';
import { DevelopmentSeeder } from '../../../src/infrastructure/persistence/development-seeder.js';
import { createPrismaClient } from '../../../src/infrastructure/persistence/prisma-client.js';
import { loadTestConfig, readSampleData, resetDatabase } from '../../helpers/test-database.js';

/** Carga inicial do ambiente de desenvolvimento e do CI. */
describe('DevelopmentSeeder', () => {
  const hasher = new DjangoPasswordHasher();
  const records = readSampleData();
  let prisma: PrismaClient;
  let seeder: DevelopmentSeeder;

  /** Conecta ao banco de teste. */
  beforeAll(() => {
    prisma = createPrismaClient(loadTestConfig().database);
    seeder = new DevelopmentSeeder(prisma, hasher);
  });
  /** Cada caso começa sem dados. */
  beforeEach(() => resetDatabase(prisma));
  /** Libera a conexão. */
  afterAll(() => prisma.$disconnect());

  /** Banco vazio recebe a fixture e um superusuário que consegue entrar. */
  it('prepara um banco vazio', async () => {
    expect(await seeder.run(records)).toEqual({ isFixtureLoaded: true, isAdminCreated: true });
    const admin = await prisma.user.findUniqueOrThrow({ where: { username: 'admin' } });
    expect(admin).toMatchObject({ isActive: true, isStaff: true, isSuperuser: true });
    expect(await hasher.verify('admin123', admin.password)).toBe(true);
    const total = records.filter(({ model }) => model === 'core.collaborator').length;
    expect(await prisma.collaborator.count()).toBe(total);
  });

  /** Reiniciar o contêiner não desfaz o que o usuário alterou. */
  it('não altera nada na segunda execução', async () => {
    await seeder.run(records);
    await prisma.collaborator.update({ where: { id: 1 }, data: { office: 'Alterado' } });
    await prisma.user.update({ where: { username: 'admin' }, data: { password: 'trocada' } });
    expect(await seeder.run(records)).toEqual({ isFixtureLoaded: false, isAdminCreated: false });
    expect((await prisma.collaborator.findUniqueOrThrow({ where: { id: 1 } })).office).toBe('Alterado');
    expect((await prisma.user.findUniqueOrThrow({ where: { username: 'admin' } })).password).toBe('trocada');
  });

  /** Um registro inválido no meio não deixa carga pela metade. */
  it('desfaz a carga quando um registro falha', async () => {
    const invalid = { model: 'core.email', pk: 999, fields: { collaborator: 9999 } };
    await expect(seeder.run([...records, invalid])).rejects.toThrow();
    expect(await prisma.collaborator.count()).toBe(0);
  });

  /** O nome da tabela vai para o SQL, então só aceita o formato do Django. */
  it('recusa modelo fora do formato', async () => {
    await expect(seeder.run([{ model: 'core.x; DROP', pk: 1, fields: {} }])).rejects.toThrow('Modelo "core.x; DROP" inválido');
  });
});
