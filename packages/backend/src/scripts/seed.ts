import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import type { PrismaClient } from '@prisma/client';
import { config as loadEnvFile } from 'dotenv';
import { loadConfig } from '../config.js';
import { DjangoPasswordHasher } from '../infrastructure/auth/django-password-hasher.js';
import { createLogger } from '../infrastructure/logging/logger.js';
import { DevelopmentSeeder } from '../infrastructure/persistence/development-seeder.js';
import type { FixtureRecord } from '../infrastructure/persistence/fixture-loader.js';
import { createPrismaClient } from '../infrastructure/persistence/prisma-client.js';

const FIXTURE = new URL('../../fixtures/sample_data.json', import.meta.url);
const MAX_ATTEMPTS = 60;
const RETRY_DELAY_MS = 1000;

/**
 * Espera o PostgreSQL aceitar conexões.
 *
 * @param prisma - Cliente Prisma.
 * @throws Error do Prisma quando o banco não responde em um minuto.
 */
async function waitForDatabase(prisma: PrismaClient): Promise<void> {
  for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt += 1) {
    const isReady = await prisma.$connect().then(() => true, () => false);
    if (isReady) return;
    await sleep(RETRY_DELAY_MS);
  }
  await prisma.$connect();
}

/**
 * Prepara o banco de desenvolvimento: dados de exemplo e usuário administrador.
 *
 * @throws Error com DEBUG desligado, porque a senha do administrador é pública.
 */
async function main(): Promise<void> {
  loadEnvFile({ path: ['.env', '../../.env'], quiet: true });
  const config = loadConfig(process.env);
  if (!config.debug) throw new Error('Carga inicial recusada: DEBUG=False. Ela só roda em desenvolvimento, com DEBUG=True.');
  const prisma = createPrismaClient(config.database);
  await waitForDatabase(prisma);
  const records = JSON.parse(readFileSync(FIXTURE, 'utf8')) as FixtureRecord[];
  const result = await new DevelopmentSeeder(prisma, new DjangoPasswordHasher()).run(records);
  createLogger(config.logLevel).info(result, 'Carga inicial concluída');
  await prisma.$disconnect();
}

await main();
