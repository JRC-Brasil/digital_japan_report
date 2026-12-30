# Graph Report - backend  (2026-12-30)

## Corpus Check
- 130 files · ~102,971 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .prod 1, .prisma 1)

## Summary
- 900 nodes · 2404 edges · 41 communities (35 shown, 6 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 90 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `479cff24`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- app.ts
- test_api_contract.py
- package.json
- auth/endpoints.ts
- iso-datetime.ts
- entity.ts
- prisma-report-repository.ts
- EntityService
- prisma-unit-of-work.ts
- FieldValues
- test-database.ts
- composition.ts
- auth-service.test.ts
- collaborators.ts
- TokenClaims
- TestServer
- auth-service.ts
- compilerOptions
- User
- config.ts
- @prisma/client
- entities.ts
- FaultLocator
- list-field.ts
- schema.ts
- development-seeder.ts
- ResourceService
- RelatedEntityService
- machines.ts
- ScenarioRunner
- EntityRepository
- resource-scenarios.ts
- scenarios.ts
- django-password-hasher.ts
- runner.ts
- principal-scenarios.ts
- capture.ts
- auth-scenarios.ts
- entrypoint.sh
- AppConfig
- FakeHasher

## God Nodes (most connected - your core abstractions)
1. `FieldValues` - 37 edges
2. `express` - 26 edges
3. `vitest` - 25 edges
4. `@prisma/client` - 23 edges
5. `EntityService` - 21 edges
6. `User` - 21 edges
7. `composeApp()` - 20 edges
8. `TestServer` - 20 edges
9. `AuthService` - 19 edges
10. `TokenClaims` - 18 edges

## Surprising Connections (you probably didn't know these)
- `negotiateContent()` --indirect_call--> `parseMediaType()`  [INFERRED]
  packages/backend/src/infrastructure/http/drf/negotiation.ts → packages/backend/src/infrastructure/http/drf/media-type.ts
- `PrismaTokenLedger` --implements--> `TokenLedger`  [EXTRACTED]
  packages/backend/src/infrastructure/persistence/prisma-token-ledger.ts → packages/backend/src/application/ports/auth.ts
- `FakeLedger` --implements--> `TokenLedger`  [EXTRACTED]
  packages/backend/test/unit/auth/auth-service.test.ts → packages/backend/src/application/ports/auth.ts
- `DjangoPasswordHasher` --implements--> `PasswordHasher`  [EXTRACTED]
  packages/backend/src/infrastructure/auth/django-password-hasher.ts → packages/backend/src/application/ports/auth.ts
- `FakeHasher` --implements--> `PasswordHasher`  [EXTRACTED]
  packages/backend/test/unit/auth/auth-service.test.ts → packages/backend/src/application/ports/auth.ts

## Import Cycles
- None detected.

## Communities (41 total, 6 thin omitted)

### Community 0 - "app.ts"
Cohesion: 0.05
Nodes (73): express, pino, Sort, createApp(), listEndpoints(), createDashboardEndpoints(), detailError(), HttpError (+65 more)

### Community 1 - "test_api_contract.py"
Cohesion: 0.06
Nodes (8): access_token(), auth_tokens(), _decode_jwt_payload(), _request(), TestDashboardAndReportsContract, TestFiltersSearchContract, TestHealthAndAuthContract, TestResourceListContract

### Community 2 - "package.json"
Cohesion: 0.05
Nodes (45): infrastructureLibraries, dependencies, express@5.2.1, jose@6.2.12, pino@10.4.0, @prisma/client@6.19.3, zod@4.6.7, devDependencies (+37 more)

### Community 3 - "auth/endpoints.ts"
Cohesion: 0.08
Nodes (37): Registration, createAuthEndpoints(), login(), logout(), me(), refresh(), register(), presentUser() (+29 more)

### Community 4 - "iso-datetime.ts"
Cohesion: 0.11
Nodes (31): CalendarDate, Clock, ClockScan, parseIsoClock(), scanClock(), scanParts(), toOffset(), toSeconds() (+23 more)

### Community 5 - "entity.ts"
Cohesion: 0.09
Nodes (28): ANTIVIRUS, COLLABORATOR, DATA_DESTROYED, DEPENDENT_ENTITIES, INSTANT, INTEGER, MACHINE, MONTHS (+20 more)

### Community 6 - "prisma-report-repository.ts"
Cohesion: 0.17
Nodes (11): NotFoundError, Listing, Slice, ReportRepository, ReportService, Report, ReportSortField, Timestamp (+3 more)

### Community 7 - "EntityService"
Cohesion: 0.14
Nodes (9): LinkRepository, CollaboratorService, deactivateFired(), EntityService, requireRecord(), createLinks(), replaceLinks(), toTimestamp() (+1 more)

### Community 8 - "prisma-unit-of-work.ts"
Cohesion: 0.13
Nodes (11): Link, OwnerRepository, ParentRepository, LinkDelegate, LinkModel, PrismaLinkRepository, toColumns(), PrismaOwnerRepository (+3 more)

### Community 9 - "FieldValues"
Cohesion: 0.17
Nodes (10): Criteria, AUDIT_FIELDS, FieldValues, escapeLike(), ModelDelegate, PARENT_SORT, PrismaEntityRepository, Row (+2 more)

### Community 10 - "test-database.ts"
Cohesion: 0.16
Nodes (10): vitest, loadSampleData(), loadTestConfig(), readSampleData(), resetDatabase(), setup(), DependentCase, DEPENDENTS (+2 more)

### Community 11 - "composition.ts"
Cohesion: 0.15
Nodes (8): DashboardRepository, DashboardService, composeApp(), DashboardStats, NOT_DELETED, PrismaDashboardRepository, fromEpoch(), PrismaTokenLedger

### Community 12 - "auth-service.test.ts"
Cohesion: 0.19
Nodes (11): TokenLedger, TokenSigner, deriveAccess(), issueRefresh(), rotateRefresh(), TokenLifetimes, TokenType, JoseTokenSigner (+3 more)

### Community 13 - "collaborators.ts"
Cohesion: 0.14
Nodes (20): ANY, CollaboratorInput, CollaboratorItem, CELLPHONE, EMAIL, SERVER_ACCESS, SERVER_ERP_ACCESS, COLLABORATOR (+12 more)

### Community 14 - "TokenClaims"
Cohesion: 0.19
Nodes (5): createJti(), nowInSeconds(), TokenService, TokenClaims, FakeLedger

### Community 15 - "TestServer"
Cohesion: 0.14
Nodes (6): Body, LinkRow, PrincipalFactory, JsonResponse, TestServer, EMAIL

### Community 16 - "auth-service.ts"
Cohesion: 0.19
Nodes (8): AuthenticationError, TokenError, AuthService, TokenPair, authenticateRequest(), readBearerToken(), notAuthenticated(), EndpointDependencies

### Community 17 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, noEmit, outDir, rootDir, sourceMap, extends, include, compilerOptions (+11 more)

### Community 18 - "User"
Cohesion: 0.21
Nodes (8): UserRepository, NewUser, normalizeEmail(), normalizeUsername(), User, PrismaUserRepository, toUser(), FakeUsers

### Community 19 - "config.ts"
Cohesion: 0.17
Nodes (16): buildDatabaseUrl(), DatabaseConfig, Environment, FALSE_VALUES, loadConfig(), loadDatabaseConfig(), LOG_LEVELS, readBoolean() (+8 more)

### Community 20 - "@prisma/client"
Cohesion: 0.20
Nodes (11): dotenv@18.0.10, dotenv, @prisma/client, closeOnSignal(), main(), createLogger(), SENSITIVE_KEYS, createPrismaClient() (+3 more)

### Community 21 - "entities.ts"
Cohesion: 0.21
Nodes (7): EntityStore, Owner, UnitOfWork, MachineItem, MachineService, EntityDefinition, ANY

### Community 22 - "FaultLocator"
Cohesion: 0.27
Nodes (6): CONSTANTS, ESCAPES, FaultLocator, JsonFault, NON_FINITE, WHITESPACE

### Community 23 - "list-field.ts"
Cohesion: 0.21
Nodes (15): zod, FieldErrors, validationError(), idListField(), ListErrors, listField(), run(), objectListField() (+7 more)

### Community 24 - "schema.ts"
Cohesion: 0.24
Nodes (16): booleanField(), dateField(), FALSE_VALUES, field(), idField(), integerField(), parseColumnInteger(), Parsed (+8 more)

### Community 25 - "development-seeder.ts"
Cohesion: 0.24
Nodes (10): PasswordHasher, ADMIN, DevelopmentSeeder, SeedResult, FixtureRecord, hasNoData(), insertRecord(), listTables() (+2 more)

### Community 28 - "machines.ts"
Cohesion: 0.27
Nodes (9): MachineInput, MACHINE, Resource, createMachineEndpoints(), parseMachine(), presentOwner(), presentSummary(), presentValues (+1 more)

### Community 29 - "ScenarioRunner"
Cohesion: 0.42
Nodes (3): ScenarioRunner, send(), Scenario

### Community 31 - "resource-scenarios.ts"
Cohesion: 0.20
Nodes (8): DETAIL_SCENARIOS, DEVICE, FIELD_VALUES, OWNER, QUERIES, RESOURCE_SCENARIOS, ResourceCase, RESOURCES

### Community 32 - "scenarios.ts"
Cohesion: 0.20
Nodes (9): AUTH_SCENARIOS, COLLABORATOR, EMAIL, HTTP_SCENARIOS, LIST_SCENARIOS, MACHINE, REPORT_SCENARIOS, SOFTWARE (+1 more)

### Community 33 - "django-password-hasher.ts"
Cohesion: 0.33
Nodes (3): createSalt(), derive, DjangoPasswordHasher

### Community 34 - "runner.ts"
Cohesion: 0.25
Nodes (7): AUDIT_KEYS, COMMON_USER, RawResponse, readBody(), stabilize(), VOLATILE_HEADERS, Identity

### Community 35 - "principal-scenarios.ts"
Cohesion: 0.22
Nodes (8): COLLABORATOR, FIELD_VALUES, LICENCE, MACHINE, PRINCIPAL_SCENARIOS, QUERIES, RULES, Step

### Community 36 - "capture.ts"
Cohesion: 0.36
Nodes (6): decodePart(), describePersistence(), main(), OUTPUT, requireEnvironment(), Observation

### Community 37 - "auth-scenarios.ts"
Cohesion: 0.29
Nodes (6): AUTH_DETAIL_SCENARIOS, INVALID_JSON, LOGIN_BODY_SCENARIOS, NON_OBJECTS, PROTOCOL_SCENARIOS, REGISTRATIONS

## Knowledge Gaps
- **1 isolated node(s):** `CHOKIDAR_USEPOLLING`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 206 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@prisma/client` connect `@prisma/client` to `package.json`, `prisma-report-repository.ts`, `prisma-unit-of-work.ts`, `FieldValues`, `test-database.ts`, `composition.ts`, `auth-service.test.ts`, `User`, `config.ts`, `development-seeder.ts`, `capture.ts`?**
  _High betweenness centrality (0.109) - this node is a cross-community bridge._
- **What connects `CHOKIDAR_USEPOLLING` to the rest of the system?**
  _1 weakly-connected nodes found - possible missing edges._
- **Should `app.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05366300366300366 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `test-database.ts` to `app.ts`, `package.json`, `iso-datetime.ts`, `auth-service.test.ts`, `TestServer`, `config.ts`, `@prisma/client`, `entities.ts`?**
  _High betweenness centrality (0.091) - this node is a cross-community bridge._
- **Should `test_api_contract.py` be split into smaller, more focused modules?**
  _Cohesion score 0.05714285714285714 - nodes in this community are weakly interconnected._
- **Why does `express` connect `app.ts` to `package.json`, `auth/endpoints.ts`, `composition.ts`, `auth-service.ts`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.051418439716312055 - nodes in this community are weakly interconnected._