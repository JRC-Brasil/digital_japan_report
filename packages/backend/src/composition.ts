import type { PrismaClient } from '@prisma/client';
import type { Express } from 'express';
import type { Logger } from 'pino';
import { AuthService } from './application/services/auth-service.js';
import { CollaboratorService } from './application/services/collaborator-service.js';
import { DashboardService } from './application/services/dashboard-service.js';
import { EntityService } from './application/services/entity-service.js';
import { MachineService } from './application/services/machine-service.js';
import { ReportService } from './application/services/report-service.js';
import { TokenService } from './application/services/token-service.js';
import type { AppConfig } from './config.js';
import { DEPENDENT_ENTITIES } from './domain/core/dependents.js';
import { SOFTWARE } from './domain/core/principals.js';
import { DjangoPasswordHasher } from './infrastructure/auth/django-password-hasher.js';
import { JoseTokenSigner } from './infrastructure/auth/jose-token-signer.js';
import { createApp } from './infrastructure/http/app.js';
import { PrismaDashboardRepository } from './infrastructure/persistence/prisma-dashboard-repository.js';
import { PrismaReportRepository } from './infrastructure/persistence/prisma-report-repository.js';
import { PrismaTokenLedger } from './infrastructure/persistence/prisma-token-ledger.js';
import { PrismaUnitOfWork } from './infrastructure/persistence/prisma-unit-of-work.js';
import { PrismaUserRepository } from './infrastructure/persistence/prisma-user-repository.js';

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_DAY = 86_400;

/**
 * Liga as implementações concretas aos serviços e à camada HTTP.
 *
 * @param config - Configuração validada.
 * @param prisma - Cliente do banco.
 * @param logger - Logger da aplicação.
 * @returns Aplicação pronta para abrir porta.
 */
export function composeApp(config: AppConfig, prisma: PrismaClient, logger: Logger): Express {
  const tokens = new TokenService(new JoseTokenSigner(config.secretKey), new PrismaTokenLedger(prisma), {
    access: config.accessTokenLifetimeMinutes * SECONDS_PER_MINUTE,
    refresh: config.refreshTokenLifetimeDays * SECONDS_PER_DAY,
  });
  const auth = new AuthService(new PrismaUserRepository(prisma), new DjangoPasswordHasher(), tokens);
  const store = new PrismaUnitOfWork(prisma);
  return createApp({
    config,
    logger,
    auth,
    dashboard: new DashboardService(new PrismaDashboardRepository(prisma)),
    reports: new ReportService(new PrismaReportRepository(prisma)),
    collaborators: new CollaboratorService(store),
    machines: new MachineService(store),
    software: new EntityService(SOFTWARE, store),
    dependents: DEPENDENT_ENTITIES.map((entity) => new EntityService(entity, store)),
  });
}
