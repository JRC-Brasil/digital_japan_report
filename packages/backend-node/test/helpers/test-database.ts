import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { config as loadEnvFile } from 'dotenv';
import type { PrismaClient } from '@prisma/client';
import { buildDatabaseUrl, loadConfig, type AppConfig } from '../../src/config.js';
import { createPrismaClient } from '../../src/infrastructure/persistence/prisma-client.js';

/**
 * Configuração dos testes de integração: a do ambiente, com o banco trocado
 * por `<DB_NAME>_test`. O banco de desenvolvimento nunca é alterado.
 *
 * @returns Configuração apontando para o banco de teste.
 */
export function loadTestConfig(): AppConfig {
  loadEnvFile({ path: ['.env', '../../.env'], quiet: true });
  const config = loadConfig(process.env);
  return { ...config, database: { ...config.database, name: `${config.database.name}_test` } };
}

/** Recria o banco de teste a partir de `db/schema.sql`, uma vez por execução. */
export default async function setup(): Promise<void> {
  const { database } = loadTestConfig();
  const maintenance = createPrismaClient({ ...database, name: 'postgres' });
  const identifier = `"${database.name.replaceAll('"', '""')}"`;
  await maintenance.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${identifier}`);
  await maintenance.$executeRawUnsafe(`CREATE DATABASE ${identifier}`);
  await maintenance.$disconnect();
  execFileSync(
    process.execPath,
    ['node_modules/prisma/build/index.js', 'db', 'execute', '--file', 'db/schema.sql', '--schema', 'prisma/schema.prisma'],
    { env: { ...process.env, DATABASE_URL: buildDatabaseUrl(database) }, stdio: 'pipe' },
  );
}

/**
 * Esvazia todas as tabelas do banco de teste e reinicia os ids.
 *
 * @param prisma - Cliente do banco de teste.
 */
export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  const [target] = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database()::text AS name`;
  if (!target?.name.endsWith('_test')) throw new Error(`Banco "${target?.name}" recusado: o nome precisa terminar em _test.`);
  const tables = await prisma.$queryRaw<{ name: string }[]>`
    SELECT quote_ident(tablename) AS name FROM pg_tables WHERE schemaname = 'public'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map(({ name }) => name).join(', ')} RESTART IDENTITY CASCADE`);
}

/** Registro no formato de fixture do Django. */
interface FixtureRecord {
  readonly model: string;
  readonly pk: number;
  readonly fields: Readonly<Record<string, unknown>>;
}

/**
 * Carrega `fixtures/sample_data.json`, a mesma massa de dados do oráculo.
 *
 * @param prisma - Cliente do banco de teste, com as tabelas vazias.
 */
export async function loadFixture(prisma: PrismaClient): Promise<void> {
  const records = JSON.parse(readFileSync('fixtures/sample_data.json', 'utf8')) as FixtureRecord[];
  for (const { model, pk, fields } of records) {
    const { collaborator: collaborator_id, machine: machine_id, software: software_id, ...columns } = fields;
    const row = JSON.stringify({ id: pk, ...columns, collaborator_id, machine_id, software_id });
    const table = model.replace('.', '_');
    await prisma.$executeRawUnsafe(`INSERT INTO ${table} SELECT * FROM jsonb_populate_record(NULL::${table}, $1::jsonb)`, row);
  }
  for (const table of new Set(records.map(({ model }) => model.replace('.', '_')))) {
    await prisma.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('${table}', 'id'), (SELECT max(id) FROM ${table}))`);
  }
}
