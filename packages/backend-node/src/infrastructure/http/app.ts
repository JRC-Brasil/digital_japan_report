import express, { type Express } from 'express';
import type { Logger } from 'pino';
import type { AuthService } from '../../application/services/auth-service.js';
import type { DashboardService } from '../../application/services/dashboard-service.js';
import type { EntityService } from '../../application/services/entity-service.js';
import type { ReportService } from '../../application/services/report-service.js';
import type { AppConfig } from '../../config.js';
import { createAuthEndpoints } from './auth/endpoints.js';
import { createDashboardEndpoints } from './dashboard/endpoints.js';
import { notFound } from './drf/errors.js';
import { mountEndpoint } from './endpoint.js';
import { createEntityEndpoints } from './entities/endpoints.js';
import { respondHealthz } from './healthz.js';
import { createSlashRedirect } from './middleware/append-slash.js';
import { createCors } from './middleware/cors.js';
import { createErrorHandler } from './middleware/error-handler.js';
import { createHostCheck } from './middleware/host.js';
import { createRequestLog } from './middleware/request-log.js';
import { denyFraming, setSecurityHeaders } from './middleware/security-headers.js';
import { createReportEndpoints } from './reports/endpoints.js';

const BODY_LIMIT = '10mb';

/** Dependências da camada HTTP. */
export interface AppDependencies {
  readonly config: Pick<AppConfig, 'debug' | 'allowedHosts' | 'corsAllowedOrigins'>;
  readonly logger: Logger;
  readonly auth: AuthService;
  readonly dashboard: DashboardService;
  readonly reports: ReportService;
  readonly entities: readonly EntityService[];
}

/**
 * Cria a aplicação Express sem abrir porta, para uso em produção e nos testes.
 *
 * A ordem dos middlewares segue a do Django: CORS, segurança e Host.
 *
 * @param dependencies - Configuração, logger e serviços.
 * @returns Aplicação com as rotas registradas.
 */
export function createApp({ config, logger, auth, dashboard, reports, entities }: AppDependencies): Express {
  const endpoints = [
    ...createAuthEndpoints(auth), ...createDashboardEndpoints(dashboard), ...createReportEndpoints(reports),
    ...entities.flatMap(createEntityEndpoints),
  ];
  const app = express();
  app.disable('x-powered-by');
  app.enable('strict routing');
  app.enable('case sensitive routing');
  app.use(createRequestLog(logger));
  app.use(createCors(config.corsAllowedOrigins));
  app.use(setSecurityHeaders);
  app.use(createHostCheck(config.allowedHosts, config.debug));
  app.use(denyFraming);
  app.all('/healthz/', respondHealthz);
  app.all('/healthz', createSlashRedirect(config.debug));
  app.use(express.raw({ type: () => true, limit: BODY_LIMIT }));
  for (const endpoint of endpoints) mountEndpoint(app, endpoint, { auth, debug: config.debug });
  app.use(() => { throw notFound(); });
  app.use(createErrorHandler(logger));
  return app;
}
