# Implementation Plan: Sensores de Teste para Migracao Django -> Node.js

**Branch**: `004-migration-test-sensors`
**Spec**: `spec.md`
**Status**: Implemented

## Objetivo

Adicionar cobertura de contrato ao backend Django sem tocar em codigo de producao, de modo que a migracao para Node.js possa ser validada por comparacao de comportamento observavel.

## Arquitetura dos Sensores

### Camada 1 - Testes de contrato em Django (pytest + APIClient)

Executam no banco de teste isolado e podem inspecionar o ORM para confirmar efeitos colaterais (soft delete, constraints, query count).

| Arquivo | Responsabilidade |
|---------|------------------|
| `packages/backend/conftest.py` | Fixtures das 14 entidades, `Report`, admin client e helpers de auth |
| `packages/backend/core/tests/test_dependent_entities.py` | CRUD, filtros, busca, paginacao e auth das 9 entidades dependentes |
| `packages/backend/core/tests/test_transversals.py` | Paginacao, busca, ordering, filtros, validacao, constraints, N+1 |
| `packages/backend/core/tests/test_dashboard.py` | KPIs e `machines_without_encryption` |
| `packages/backend/core/tests/test_controllers.py` | Lacunas de Collaborators, Machines e Software |
| `packages/backend/reports/tests.py` | Listagem, geracao e exportacao no estado atual |
| `packages/backend/config/tests.py` | `healthz` e rota inexistente |
| `packages/backend/accounts/tests.py` | Claims JWT, expiracao, rotacao, blacklist, hash e register |

### Camada 2 - Suite de contrato black-box (`contract_tests/`)

`packages/backend/contract_tests/test_api_contract.py` usa apenas `urllib`, `json`, `base64` e `pytest`. Nao importa Django nem acessa banco.

- Entrada: `API_BASE_URL` (obrigatoria para rodar; sem ela os testes sao pulados).
- Credenciais: `CONTRACT_USERNAME` / `CONTRACT_PASSWORD` (default `admin` / `admin123`, seed de desenvolvimento).
- Cobertura: healthz, login/claims, `/me/`, envelope e auth dos 12 recursos, pagina invalida, query params de filtros/busca/ordering, dashboard, reports e exportacao.
- Reuso: o mesmo arquivo roda contra o Django hoje e contra o Node.js depois, sem alteracao.

### Dados e estado

- A suite de contrato assume o banco semeado do ambiente (`sample_data.json`: 19 reports, 5 collaborators, 5 machines, 5 software, superuser `admin`).
- Testes em Django criam seus proprios dados via fixtures e `pytest.mark.django_db`.

## Decisoes tecnicas

- **Sem dependencia nova**: `urllib` em vez de `requests`; `pytest` e `pytest-django` ja estao no projeto.
- **Comportamentos inesperados sao travados, nao corrigidos**: exportacao via `?format=` retorna 404 por negociacao do DRF; recriacao apos soft delete de unique global gera `IntegrityError`; `ServerAccess`/`ServerErpAccess` sem ordenacao.
- **Fixtures reutilizaveis** no `conftest.py` em vez de duplicar criacao de registros.

## Fases

1. **Fundacao**: fixtures das 14 entidades, `Report`, `admin_api_client` e helpers.
2. **Entidades dependentes**: matriz parametrizada das 9 entidades (list, create, detail, put, patch, delete, filter, search, auth).
3. **Transversais**: paginacao, busca/ordering, filtros, validacao/erros, soft delete/constraints, N+1.
4. **Restantes**: dashboard, reports, healthz/404, JWT/auth.
5. **Contrato black-box**: suite HTTP pura + execucao contra backend real.
6. **Documentacao**: spec 004, ROADMAP, README e docs/INFRA.

## Riscos e mitigacoes

- **Suite de contrato depende de seed**: documentar credenciais de dev e comando; falha explicita se login nao funcionar.
- **Quirks do DRF podem parecer bugs**: cada quirk tem teste e comentario explicando que e comportamento caracterizado.
- **Node.js precisara reproduzir detalhes**: o inventario `contracts/api-surface.md` lista status, corpos e invariantes esperados.
