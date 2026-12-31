# Feature Specification: Sensores de Teste para Migracao Django -> Node.js

**Feature Branch**: `004-migration-test-sensors`
**Created**: 2026-12-22
**Status**: Implemented
**Input**: Criar, somente com testes, a cobertura de contrato que falta no backend Django para servir de sensor de paridade na futura migracao da API para Node.js. Nenhum codigo de producao pode ser alterado; a migracao ocorre apenas depois que a suite estiver completa e verde.

## Contexto

O backend Django (`packages/backend/`) tem 14 modelos, 12 endpoints CRUD, autenticacao JWT, dashboard e relatorios. A cobertura anterior (49 testes) cobria apenas parte de Collaborators, Machines e Software. A migracao para Node.js precisa preservar o estado atual — inclusive funcionalidades incompletas e comportamentos inesperados — e para isso precisa de testes que travem o contrato observavel da API.

A estrategia e uma suite de **sensores de paridade**:

1. Testes de contrato em Django (pytest + APIClient) que caracterizam rotas, payloads, status, filtros, paginacao, erros, constraints e regras atuais.
2. Testes de contrato black-box (`contract_tests/`) que falam HTTP puro contra `API_BASE_URL`. Hoje rodam contra o Django; apos a migracao rodam contra o Node.js **sem reescrita**.

## Clarifications

### Session 2026-12-22

- Q: O Django Admin entra no escopo da migracao? -> A: Nao. Pode ser removido; o Prisma Studio fica como ferramenta de desenvolvimento e RBAC fica para o backlog.
- Q: Onde os testes devem ser escritos? -> A: Em Django (pytest). A migracao para Node.js so comeca depois que a suite adicional estiver concluida e verde.
- Q: Qual o nome da spec? -> A: `specs/004-migration-test-sensors/`.
- Q: O frontend entra no escopo? -> A: Nao. O escopo e exclusivamente a API/backend.
- Q: Nenhuma alteracao de codigo de producao e permitida? -> A: Sim, apenas arquivos de teste, fixtures de teste e documentacao.
- Q: O estado atual deve ser preservado? -> A: Sim, inclusive placeholders e comportamentos inesperados.

## Escopo

### Dentro do escopo

- Todos os 12 recursos CRUD (Collaborators, Machines, Software e as 9 entidades dependentes).
- Paginacao, busca, ordenacao, filtros e formato de erros.
- Soft delete, FK `PROTECT`, unique constraints parciais e restore.
- Ausencia de N+1 nas listagens de Machines e Collaborators.
- Dashboard stats.
- Reports: listagem, geracao, 404 e exportacao no estado atual.
- `healthz` e 404 de rota inexistente.
- Auth: claims JWT, expiracao, roteamento/blacklist de refresh, hash de senha Django, `/me/` e `register`.
- Suite de contrato black-box reutilizavel entre Django e Node.js.

### Fora do escopo

- Django Admin (removido do escopo por decisao explicita).
- RBAC / permissoes por papel.
- Frontend e testes E2E Playwright.
- Implementacao de exportacao PDF/XLSX.
- Alteracoes em codigo de producao.
- Migracao para Node.js (ocorre depois, usando esta suite como gate).

## User Scenarios & Testing

### US1 - Cobertura das entidades dependentes (P1)

Como mantenedor, quero testes HTTP completos das 9 entidades dependentes para garantir que a migracao preserve listagem, criacao, detalhe, atualizacao total/parcial, soft delete, filtros e busca.

**Acceptance**:

1. Para cada entidade, `GET` lista com envelope DRF e campos do modelo.
2. `POST` retorna 201 e persiste; `GET detail` retorna o registro.
3. `PUT` e `PATCH` atualizam; `DELETE` e soft delete (204, some da listagem, `all_objects` mantem).
4. Filtros aceitos retornam apenas registros correspondentes; busca funciona quando o recurso declara `search_fields`.
5. Sem token retorna 401.

### US2 - Contrato transversal (P1)

Como mantenedor, quero testes transversais para travar paginacao, filtros, busca, ordering, validacao, constraints, soft delete e N+1.

**Acceptance**:

1. Envelope `{count, next, previous, results}` com 20 itens por pagina; pagina invalida retorna 404.
2. Todos os filtros declarados em `core/filters.py` respondem 200.
3. Erros de validacao retornam 400 com chave por campo; 404/405 corretos.
4. Unique constraints, FK `PROTECT` e unicidade parcial de vinculos ativos sao verificados.
5. Quantidade de queries nao cresce com o numero de linhas em Machines e Collaborators.

### US3 - Dashboard, reports, healthz e auth (P1)

Como mantenedor, quero travar os endpoints restantes e o formato de autenticacao para que o Node.js aceite os mesmos usuarios e tokens.

**Acceptance**:

1. Dashboard retorna chaves exatas e contagens agregadas; banco vazio retorna zeros.
2. Reports lista 19 registros, gera relatorio, 404 para inexistente e preserva o comportamento atual de exportacao.
3. `healthz` responde 200 sem banco/autenticacao.
4. JWT tem `user_id`, `token_type`, `jti`, `exp`/`iat`; access 30 min, refresh 1 dia; rotacao invalida refresh anterior.
5. Usuarios usam hash `pbkdf2_sha256$`; `register` e staff-only e nao expoe senha.

### US4 - Suite de contrato black-box (P1)

Como mantenedor, quero uma suite HTTP pura executavel contra qualquer backend para comparar Django e Node.js.

**Acceptance**:

1. Suite usa `urllib` e `json`, sem importar Django.
2. Sem `API_BASE_URL`, os testes sao pulados.
3. Com backend de pe e seed, todos os testes passam contra o Django.

### Edge Cases

- Exportacao de relatorio com `?format=pdf|xlsx` cai na negociacao de conteudo do DRF e retorna 404 antes da view; sem `format` retorna 400; sem autenticacao e sem `format` retorna 401.
- Recriar colaborador com `full_name` apos soft delete passa pelo serializer mas falha no banco com `IntegrityError` (unique global).
- `ServerAccess` e `ServerErpAccess` nao possuem `ordering` declarado (warning de paginacao sem ordenacao).

## Functional Requirements

- **FR-001**: A suite deve cobrir as 54 rotas CRUD das 9 entidades dependentes.
- **FR-002**: A suite deve cobrir lacunas de Collaborators, Machines e Software (patch, delete, filtros, validacao, relacoes N:N).
- **FR-003**: A suite deve verificar o contrato de paginacao, busca, ordering, filtros, erros, constraints e N+1.
- **FR-004**: A suite deve cobrir Dashboard, Reports, `healthz` e auth/JWT.
- **FR-005**: A suite de contrato black-box deve depender apenas de `API_BASE_URL` e credenciais via variaveis de ambiente.
- **FR-006**: Nenhum arquivo de producao deve ser alterado.
- **FR-007**: A documentacao da spec e do repositorio deve refletir os testes e comandos adicionados.
- **FR-008**: Comportamentos atuais inesperados devem ser travados como estao, sem correcao.

## Success Criteria

- **SC-001**: `pytest -q` em `packages/backend/` executa 218 testes verdes (53 pulados da suite de contrato sem `API_BASE_URL`).
- **SC-002**: Com o backend de pe, `API_BASE_URL=http://localhost:8000 pytest contract_tests -q` executa 47 testes verdes.
- **SC-003**: `git diff` nao contem alteracoes em codigo de producao; apenas testes e documentacao.
- **SC-004**: `python manage.py check` e `makemigrations --check --dry-run` continuam limpos.
