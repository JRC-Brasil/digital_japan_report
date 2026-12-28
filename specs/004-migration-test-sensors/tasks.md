# Tasks: Sensores de Teste para Migracao Django -> Node.js

**Input**: Design documents from `/specs/004-migration-test-sensors/`
**Prerequisites**: `spec.md`, `plan.md`, `contracts/api-surface.md`
**Tests**: Esta spec produz exclusivamente testes e documentacao.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependencias)
- **[Story]**: User story correspondente (US1..US4)
- Caminhos exatos incluidos em cada task

---

## Phase 1: Fundacao (Fixtures)

- [x] T001 Expandir `packages/backend/conftest.py` com fixtures para Email, Cellphone, Wifi, AntiVirus, Server, ServerAccess, ServerErpAccess, DataDestroyed, PenDrive e `admin_api_client`

## Phase 2: Entidades dependentes (US1)

- [x] T002 [US1] Criar `packages/backend/core/tests/test_dependent_entities.py` com matriz parametrizada das 9 entidades: list, create, retrieve, put, patch, delete (soft), filtro, busca e 401
- [x] T003 [US1] Adicionar em `packages/backend/core/tests/test_controllers.py` lacunas de Software (create/patch/delete), detalhe/relacoes N:N de Collaborator, `emails` ignorado no update, computed `antivirus` e delete de Machine

## Phase 3: Transversais (US2)

- [x] T004 [US2] Criar `packages/backend/core/tests/test_transversals.py` com paginacao (20/pagina, pagina invalida), busca, ordering, filtros declarados, validacao/erros, auth dos 12 recursos, soft delete, FK `PROTECT`, unique constraints parciais, `restore()` e contagem de queries (N+1)

## Phase 4: Dashboard, reports, healthz e auth (US3)

- [x] T005 [US3] Criar `packages/backend/core/tests/test_dashboard.py` com chaves exatas, agregacoes, banco vazio e 401
- [x] T006 [US3] Criar `packages/backend/reports/tests.py` com listagem dos 19, paginacao, generate, 404 e exportacao no estado atual
- [x] T007 [US3] Criar `packages/backend/config/tests.py` com `healthz` sem banco/auth e 404 de rota inexistente
- [x] T008 [US3] Expandir `packages/backend/accounts/tests.py` com claims/expiracoes JWT, Bearer real, hash `pbkdf2_sha256`, rotacao/blacklist, login invalido, `/me/` e `register` staff-only

## Phase 5: Suite de contrato black-box (US4)

- [x] T009 [US4] Criar `packages/backend/contract_tests/test_api_contract.py` com HTTP puro (`urllib`), pulada sem `API_BASE_URL`
- [x] T010 [US4] Executar suite Django completa (`pytest -q`) e corrigir testes para refletir o comportamento real
- [x] T011 [US4] Executar suite de contrato contra o backend Django de pe e confirmar todos os testes verdes

## Phase 6: Documentacao

- [x] T012 [P] Criar `specs/004-migration-test-sensors/spec.md`, `plan.md`, `tasks.md` e `contracts/api-surface.md`
- [x] T013 [P] Atualizar `ROADMAP.md` com a spec 004 e o estado dos sensores
- [x] T014 [P] Atualizar `README.md` com o comando da suite de contrato
- [x] T015 [P] Atualizar `docs/INFRA.md` com secao de testes e sensores de contrato
