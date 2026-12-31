# Handoff — Migração do backend Django para Node.js

> **Missão:** migrar `packages/backend` (Django) para Node.js/TypeScript mantendo paridade estrita do contrato HTTP observável da API.
> **Ticket Jira:** `DJR-178` — Migrar backend Django para Node.js mantendo paridade da API (Em Progresso, 13 pts, sprint 33, fixVersion `0.5.0`).
> **Branch:** `DJR-178_migracao_backend_django_para_node` (derivada de `develop` em `17341f1`).
> **Plano detalhado (fora do repo, não versionado):** `C:\Users\gabriel.povoa\.opencode\plan\20261228-migracao-backend-django-para-node.md`.
> **Sensores de contrato:** `specs/004-migration-test-sensors/contracts/api-surface.md` e `packages/backend/contract_tests/test_api_contract.py`.
> **Atualizado em:** 2026-12-31. Projeto pausado, com retorno previsto para o fim de janeiro de 2027.

## Como retomar

1. Ler este handoff inteiro e, quando disponível na máquina, o plano detalhado.
2. Conferir estado real antes de agir:

   ```powershell
   git status --short
   git branch --show-current
   git log --oneline -3
   ```

3. Continuar pela primeira caixa `[ ]` da seção **Progresso por fatia**, respeitando as decisões fechadas.
4. Antes de commitar: mostrar `git status` + diff, pedir confirmação e usar Conventional Commit com prefixo `DJR-178`.
5. Nunca fazer `push`, PR ou merge sem pedido explícito.

## Estado atual (o que já foi feito)

- Spec 004 (sensores pytest + contract suite + docs + `graphify-out/`) commitada em `ddcd24e` na branch do ticket.
- `develop` local limpa em `origin/develop` (`17341f1`); o commit da spec 004 vive apenas na branch `DJR-178_...`.
- Ticket `DJR-178` criado no projeto `DJR` com descrição, sprint ativa (`Gerador de PDF`, id 33), 13 story points, `fixVersion 0.5.0` (id 10225), responsável `gabriel.povoa` e status `Em Progresso`.
- Fatia 0 commitada em `7f837b7`, Fatia 1 em `861c6fa`, Fatia 2 em `700217e`, Fatia 3 em `f6e5604` e Fatia 4 em `479cff2`. Fatia 5 commitada em `c0da437`.
- **Falta:** abrir o PR para `develop`, passar no CI do GitHub (ainda não rodou com o Node), fazer o deploy em staging e fechar o `DJR-178`.
- Baseline Django de 2026-12-29: `pytest -q` com 218 aprovados e 53 pulados (47 do contrato, que exigem `API_BASE_URL`, e 6 de busca em recursos sem `search_fields`); `contract_tests` com 47 aprovados e nenhum pulado contra o Django isolado.
- `packages/backend`: lint, typecheck, 953 testes Vitest e build limpos no Node 24 local e no Node 22 em Linux (`node:22-slim`).
- Os 740 cenários do catálogo dão o mesmo resultado no Node e cobrem as 82 operações da API. Os 47 testes do `contract_tests` passam contra o Django e contra o Node, sem nenhum pulado.
- Compatibilidade Django↔Node medida com os dois no mesmo banco: tokens, senhas, rotação e blacklist valem nos dois sentidos.

## Decisões fechadas (Q1–Q23 — não reabrir sem pedido)

| ID | Decisão |
|----|---------|
| Q1 | Paridade estrita: preservar todos os quirks observáveis; correções só em ticket próprio. |
| Q2 | Reutilizar schema PostgreSQL existente via Prisma introspectado (`db pull`, `@@map`/`@map`); sem `prisma migrate`; `django_migrations` intocada. |
| Q3 | Auth compatível com simplejwt: HS256 com mesmo `SECRET_KEY`, claims `user_id`/`token_type`/`jti`/`iat`/`exp`, access 30 min, refresh 24 h, rotação + blacklist nas tabelas `token_blacklist_*`, senha `pbkdf2_sha256$` via `node:crypto`; JWT com `jose`. |
| Q4 | Stack do `expiry_guardian`: TS strict, Express 5.2.1, Prisma 6.19.3, Zod 4.6.7, Pino 10.4.0, `jose` 6.2.12, Node 22 LTS; testes com **Vitest**. |
| Q5 | Novo `packages/backend-node` coexistindo com Django até a paridade; swap e remoção do Django no último incremento. |
| Q6 | Camadas `domain` / `application` / `infrastructure/{http,persistence}` com paridade 1:1 controller/service/repository. |
| Q7 | Erros públicos no envelope DRF (`{"detail": ...}`, `{campo: ["msg"]}`); nada de `application/problem+json` nas rotas públicas. |
| Q8 | `/admin/`, static/WhiteNoise e Django Admin fora do escopo; `/healthz/` mantido sem banco. |
| Q9 | Versão `0.5.0` criada no Jira e usada como `fixVersion`. |
| Q10 | `contract_tests` permanece em pytest, sem reescrita, como gate bloqueante de CI. |
| Q11 | Vitest: unitários de domain/application com fakes + integração Postgres real; contract pytest black-box. |
| Q12 | `db/schema.sql` versionado como snapshot para banco limpo de testes/CI; produção usa banco existente. |
| Q13 | Manter nomes de env atuais (`DB_*`, `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, lifetimes); montar `DATABASE_URL` internamente. |
| Q14 | Preservar entrypoint/seed: aguardar Postgres, carregar fixture se tabelas vazias, admin/admin123 em dev; sem migrate no Node. |
| Q15 | CI, Docker e CD no mesmo ticket, no último incremento. |
| Q16 | Ordem: fundação → reports/dashboard → 9 dependentes → 3 principais → swap/remoção Django + infra/docs. |
| Q17 | ADR 0002 + README, ROADMAP, docs/INFRA, docs/BACKEND e glossário no mesmo ticket. |
| Q18 | Commitar `packages/backend/graphify-out/`; no swap regenerar o grafo do Node. |
| Q19 | Remover Django no fim do mesmo ticket após paridade 82/82, CI verde e revisão. |
| Q20 | `packages/backend-node` standalone (package.json/lock próprios), sem workspaces na raiz; frontend intocado. |
| Q20.1 | ESLint flat config + `tsc --noEmit` + Vitest + contract pytest no CI. |
| Q21 | Commit da spec 004 feito como primeiro commit; branch do ticket parte dele. |
| Q22 | 500 não tratado (ex.: único após soft delete) mantém status 500 com JSON genérico `{detail: ...}` sem stack. |
| Q23 | Schema congelado neste ticket; evolução futura decidida em ADR própria. |

## Checklist DDD

- [ ] **D1** Bounded contexts explícitos (`auth`, `core`, `reports`) sem mistura de regras.
- [ ] **D2** Linguagem ubíqua consistente e registrada em `GLOSSARY.md`.
- [ ] **D3** Dependência unidirecional: `domain` sem infra; `application` depende de portas; `infrastructure` implementa portas.
- [ ] **D4** Invariantes no domínio: `fired⇒status=false`, vínculo de máquina, restore de relação soft-deleted, `encrypted`/`antivirus`, aliases.
- [ ] **D5** Sem over-engineering: não criar agregados/eventos novos (sistema é CRUD de compliance; foco em paridade).
- [ ] **D6** Repositórios como portas + Unit of Work (`$transaction`) para escritas múltiplas.
- [ ] **D7** Anti-corruption layer: schema Django, PBKDF2 e tokens simplejwt isolados em `infrastructure`.
- [ ] **D8** Erros de domínio/aplicação mapeados na borda HTTP para envelope DRF.
- [ ] **D9** Transações explícitas em `CollaboratorService.create/update` e `MachineService.create/update`.
- [ ] **D10** Decisões documentadas em ADR 0002, glossário e docs.

## Checklist Kaizen

- [ ] **K1** Fatias verticais pequenas e reversíveis; cada fatia compila, passa lint/tsc/testes.
- [ ] **K2** PDCA por fatia: Plan → Do → Check (lint/tsc/Vitest/contract) → Act.
- [ ] **K3** Gemba: medir Django real (baseline, respostas de oráculo) antes de supor.
- [ ] **K4** Eliminar desperdício: não reescrever sensores, não criar workspaces/migrations/features sem uso.
- [ ] **K5** Padronizar scripts, helpers DRF, `db/schema.sql`, ESLint/tsc/Vitest e JSDoc PT-BR.
- [ ] **K6** Poka-yoke: contract gate bloqueante, ESLint de fronteira de camadas, integração Postgres real, CI Node 22.
- [ ] **K7** Fatiar risco: coexistência Django/Node até 82/82; swap só no fim.
- [ ] **K8** Confirmar antes de remover/limpar; nunca apagar sem confirmação.
- [ ] **K9** Não refatorar código existente sem pedido explícito.
- [ ] **K10** Registrar aprendizado: ADR 0002, docs/ROADMAP e resumo no Jira/KB.

## Progresso por fatia

### Fatia 0 — Preparação do git e fundação

- [x] Abrir ticket `DJR-178`, criar versão `0.5.0`, aplicar campos e reler por REST.
- [x] Commitar spec 004 + sensores + `graphify-out/` e mover o commit para a branch do ticket.
- [x] Subir Django/Postgres via Docker, rodar `pytest -q` e `contract_tests` contra Django (baseline).
- [x] Criar `packages/backend-node` standalone (package.json, tsconfig, ESLint, Vitest, Pino, `config.ts`, `app.ts`, `/healthz/`), scripts npm e validar lint/typecheck/build.
- [x] Gerar `db/schema.sql`, validar `prisma db execute`, rodar `prisma db pull`, revisar `prisma/schema.prisma`, `prisma generate`; copiar `fixtures/sample_data.json`.
- [x] Capturar do oráculo Django respostas de borda (shapes create/update, 401/404/405, `?format=`, `/api/`, trailing slash, JSON inválido, login/refresh/logout, mensagens de validação, linhas de blacklist).
- [x] Check da fatia (lint, typecheck, testes, build, Node 22).
- [x] Revisão do diff e commit.

### Fatia 1 — Fundação HTTP + Auth/JWT

- [x] Middlewares HTTP (CORS, Host, content negotiation `?format=`, JSON parser, Bearer, 404/405, erro DRF) e Pino com redact.
- [x] `domain/auth`, portas, `AuthService`, `infrastructure/auth` (jose/PBKDF2/blacklist Prisma), rotas `/api/auth/{login,refresh,logout,me,register}/` e `/healthz/`.
- [x] Testes Vitest unit + integração portando `accounts/tests.py` e `config/tests.py`; subset de contrato HealthAndAuth.
- [x] Cross-compat JWT/PBKDF2 Django↔Node validada; check da fatia.
- [x] Revisão do diff e commit.

### Fatia 2 — Reports e Dashboard

- [x] `domain/reports`, `ReportService`, repositório Prisma, rotas de reports (quirks de export) e dashboard stats.
- [x] Testes Vitest portando `reports/tests.py` e `test_dashboard.py`; contract de dashboard/reports; check da fatia.
- [x] Revisão do diff e commit.

### Fatia 3 — Nove entidades dependentes + base CRUD

- [x] Base orientada por metadados: `domain/core/entity.ts`, `EntityService`, `PrismaEntityRepository` e `http/entities/` (validação, filtros, busca, ordenação, serialização, soft delete).
- [x] Implementar `emails`, `cellphones`, `wifi`, `antivirus`, `servers`, `server-access`, `erp-access`, `data-destroyed`, `pen-drives`.
- [x] Testes Vitest portando `test_dependent_entities.py` e transversais aplicáveis; check da fatia.
- [x] Revisão do diff e commit.

### Fatia 4 — Três entidades principais + paridade 82/82

- [x] Collaborator, Machine e Software completos (list/detail/write, transações, invariantes, unique ativos/soft-deleted, filtros, sem N+1, ano UTC, datas) e a raiz `GET /api/`.
- [x] Testes Vitest portando `test_controllers.py`, `test_services.py`, `test_repositories.py`, `test_date_fields.py` e restante de `test_transversals.py`.
- [x] Gate: `contract_tests` completo contra Django e Node, 0 failed/0 skipped; catálogo de borda igual.
- [x] Revisão do diff e commit.

### Fatia 5 — Swap, infra, CI/CD e documentação

- [x] Mover `packages/backend-node` para `packages/backend`, preservar `contract_tests/` e fixtures, remover Django.
- [x] Dockerfiles dev/prod Node 22, entrypoint sem migrate, ajustar compose; validar ponta a ponta local.
- [x] CI com job Node + Postgres + schema.sql + Vitest + build + seed + contract pytest; CD sem `manage.py migrate`.
- [x] Regenerar `graphify-out/` do Node.
- [x] Criar ADR 0002, GLOSSARY e atualizar README, ROADMAP, docs/INFRA, docs/BACKEND e os fatos do CLAUDE.md.
- [x] Sincronizar Jira/KB: resumo comentado no `DJR-178` e página "Retomada do projeto" no livro "Digital Japan Report [DJR]" do KB.
- [x] Check final e commit.

## Quirks que não podem ser corrigidos (resumo)

1. `GET /api/reports/<n>/?format=pdf|xlsx|csv` → 404 do content negotiation antes da auth; `?format=json` segue normal.
2. Recriar campo único global após soft delete → 500 (não 400); duplicado ativo → 400.
3. `PUT` de collaborator ignora `emails`; vínculos N:N só mudam se `software_ids`/`machine_ids` estiverem presentes.
4. Machine `collaborator_id` omitido = no-op; `null` remove; create sem o campo não vincula.
5. `ServerAccess`/`ServerErpAccess` sem ordering default.
6. `fired=True` força `status=False`; PATCH só de `status` não reativa desligado.
7. `soft_delete`/`restore` não alteram `updated_at`.
8. Computeds e vínculos ignoram registros soft-deleted.
9. Campos opcionais sem atributo no modelo são omitidos da saída do serializer de escrita.

## Correções ao plano detalhado (medidas no Django em 2026-12-29)

O catálogo `packages/backend/test/fixtures/oracle-catalog.json` guarda 740 respostas reais. Onde ele diverge do plano, vale o catálogo (Q1, paridade estrita):

1. **Ano do antivírus é UTC**, não `America/Sao_Paulo`: o serializer usa `timezone.now().year`, e `timezone.now()` é UTC. Só muda o resultado entre 21h e 24h de 31/dez.
2. **Timestamps saem com `-03:00`**, não `Z`. A exceção é `POST /api/reports/<n>/generate/`, que devolve `last_generated` com `Z`.
3. **Microssegundos são devolvidos** (`.123456`). O `Date` do JavaScript guarda só milissegundos, então `domain/shared/timestamp.ts` trata o instante como texto. O Prisma grava o texto sem perder precisão, mas corta na leitura; por isso `persistence/timestamp-reader.ts` lê as datas com `to_char`.
4. **Refresh rotacionado não grava linha** em `token_blacklist_outstandingtoken`; só o login grava. O token antigo é que entra na blacklist.
5. **`software_ids` inexistente devolve 500**, por violação de chave estrangeira, e não 400.
6. **Filtro booleano só entende `true`/`false`, `True`/`False` e `2`/`3`** (os valores do formulário HTML do Django): `1` ou texto inválido são ignorados. FK ou inteiro inválido devolve 400.
7. `?page=last` funciona; `?format=api` com `Accept: application/json` devolve 406; `POST` sem barra final devolve 500 com `DEBUG=True`.
8. `POST /healthz/` devolve 403 (CSRF do Django). O Node também responde 403, com corpo JSON.

### Diferenças aceitas no Node

- Onde o Django devolve página HTML ou texto de depuração (404 fora da API, 400 de Host, 403 do healthz, 500 sem barra final), o Node devolve o mesmo status com JSON.
- `Accept: text/html` recebe JSON, porque a página navegável do DRF está fora do escopo.
- `OPTIONS` sem preflight devolve `{}`, e não a descrição da rota gerada pelo DRF.
- O texto de erro para corpo que não é UTF-8 ou multipart inválido não repete o detalhe do Python.
- Datas gravadas pelo Node têm precisão de milissegundos; saem com seis dígitos, os três últimos zerados.
- Números com dígitos de outros alfabetos (`١`) são aceitos pelo Django e recusados pelo Node, em página, filtro, id e corpo.
- Número JSON enviado em campo de texto pode mudar de forma: `1.0` vira `1` no Node e `1.0` no Django, e inteiro acima de 2^53 perde dígitos. O mesmo vale para o número citado na mensagem de vínculo inexistente. `1e400` em vínculo devolve 400 no Node e 500 no Django.
- `?search=` com `ı` (i sem ponto) ou com caracteres de controle como separador não encontra os mesmos registros.
- Data sem fuso nas últimas três horas de 9999 é recusada com 400. O Django aceita e depois não consegue ler o registro.
- Em formulário (`multipart` ou `urlencoded`), o DRF grava `false` em booleano ausente; o Node usa o valor padrão do campo. O frontend só envia JSON.
- O sufixo `.json` nas rotas dos cadastros (`/api/collaborators.json`, `/api/.json`), que o roteador do DRF cria sozinho, não existe no Node. O frontend e o `contract_tests` não usam.
- Número de relatório com UTF-8 inválido na URL devolve 400 no Node e 404 no Django. Com `%0A`, só o header `Vary` muda.
- O DRF remove das pontas do texto alguns caracteres de controle que o `trim` do JavaScript mantém, e o contrário vale para o BOM.

Limites do catálogo: foi capturado com `DEBUG=True`, e corpos que não são JSON aparecem só como o tipo de conteúdo. O campo `antivirus` da máquina 1 é `true` porque a fixture tem registro de 2026; a partir de 2027 o Django passa a devolver `false`. O teste de paridade roda com o relógio parado em 30/dez/2026; quem recapturar o catálogo depois disso precisa ajustar `CAPTURE_TIME`, em `oracle-parity.test.ts`.

O `onDelete` do Prisma ficou `NoAction`, como está no banco, e não `Restrict` como no plano. Assim `prisma db pull` não gera diferença.

### Medido na Fatia 2

1. `GET /api/reports/` aceita `?ordering=` por qualquer campo do serializer, mesmo sem configuração na view: é o padrão do DRF. `?search=` e `?status=` são ignorados.
2. Os links `next` e `previous` saem com a query em ordem alfabética, codificada como no `urlencode` do Python, e com `https` quando o proxy envia `X-Forwarded-Proto: https`.
3. A geração não lê o corpo da requisição, então JSON inválido não falha.
4. Erro 500 sai sem o header `Allow`.
5. O fuso de saída segue o horário de verão da data: em dezembro de 2018, por exemplo, é `-02:00`.

### Medido na Fatia 3

1. Filtros e busca valem também em `GET`, `PUT`, `PATCH` e `DELETE` de um registro: fora do filtro dá 404, e filtro inválido dá 400.
2. `?ordering=collaborator` ordena por `full_name` do colaborador, e `?ordering=machine` por `model` da máquina, não pelo id.
3. `?year=2024.5` corta a parte decimal e encontra 2024; número fora da faixa do banco devolve lista vazia.
4. `PUT` exige só os campos sem valor padrão e mantém o valor atual dos que faltam.
5. Data e hora seguem o `fromisoformat` do Python 3.11 e, se ele recusar, a expressão do Django: aceitam `20240310T123000Z`, `2024-W10-7`, `2024-3-1 1:2` e data sem hora. Sem fuso, vale São Paulo. A versão em C do Python aceita mais do que a documentada, como `12.5`; `drf/iso-clock.ts` segue a versão em C. Foram comparados 27.007 textos.
6. O Prisma não protege `%` e `_` em `contains`; o repositório faz isso.

### Medido na Fatia 4

1. O mesmo id repetido em `software_ids` ou `machine_ids` devolve 500 e desfaz tudo: os índices `unique_active_collaborator_*` só aceitam um vínculo ativo por par.
2. A máquina continua mostrando o colaborador removido, porque a remoção não desfaz o vínculo e o Django lê o nome sem filtrar removidos. Vincular de novo esse colaborador é recusado com 400.
3. `emails` é validado na alteração, embora seja ignorado: e-mail em branco devolve 400. Em `PATCH`, os campos que faltam dentro de cada e-mail são aceitos.
4. Filtro de texto (`office`, `type`, `type_licence`, `departament`) compara o valor inteiro, sem espaços nas pontas, e recusa caractere nulo com 400.
5. Nestes três cadastros a ordenação aceita só os campos configurados na view; outro campo é ignorado.
6. A data aceita `20240310`, `2024-W10-7` e `2024-3-1`, e recusa qualquer hora. Foram comparados 20.000 textos com o `parse_date` do Django, todos iguais.
7. A raiz `/api/` repete o `?format=` recebido em cada endereço.
8. O primeiro e-mail e o primeiro colaborador da máquina saem na ordem do banco, sem ordenação definida, nos dois backends.

### Medido na Fatia 5

1. A ordem de texto muda com a `libc` do PostgreSQL: 12 cenários do catálogo falham em `postgres:16-alpine`, que é a imagem do staging, e passam em `postgres:16`. O CI passou a usar a imagem Debian.
2. Recarga automática em pasta montada do Windows só funciona com `CHOKIDAR_USEPOLLING=true`.
3. As primeiras conexões levaram 2 s só com o Node no Windows e `DB_HOST=localhost`. Em Docker, a requisição mais lenta do contrato levou menos de 0,3 s.
4. A transação (`PrismaUnitOfWork`) tem limite de 30 s, porque o padrão de 5 s do Prisma cortaria listas longas de vínculos.

### Antes do primeiro deploy

- Conferir se o banco do staging tem a migração `core.0003` do Django ([passo a passo](../../infra/staging/README.md#troca-do-django-pelo-node)).
- `/admin/` deixa de existir. Era a única tela dos nove cadastros dependentes e da administração de usuários.

## Oráculo Django isolado

Usa banco próprio, sem tocar no banco de desenvolvimento. Os contêineres `djr178-oracle-db` (porta 55432) e `djr178-oracle-api` (porta 8002) já existem na máquina, parados:

```powershell
docker start djr178-oracle-db djr178-oracle-api
```

A captura exige banco recém-semeado. Para recriar, em `packages/backend`:

```powershell
docker stop djr178-oracle-api
docker exec djr178-oracle-db dropdb -U oracle oracle
docker exec djr178-oracle-db createdb -U oracle oracle
docker start djr178-oracle-api
$env:ORACLE_URL = "http://localhost:8002"
$env:DATABASE_URL = "postgresql://oracle:oracle@localhost:55432/oracle"
npm run oracle:capture
```

## Testes de integração do Node

Recriam o banco `<DB_NAME>_test` a cada execução, a partir de `db/schema.sql`; o banco de `DB_NAME` não é alterado. Usam as variáveis `DB_*` do ambiente ou do `.env`. Fora do Docker, com o banco do oráculo:

```powershell
$env:DB_HOST = "localhost"; $env:DB_PORT = "55432"
$env:DB_NAME = "oracle"; $env:DB_USER = "oracle"; $env:DB_PASSWORD = "oracle"
npm run test
```

`test/integration/http/oracle-parity.test.ts` repete o catálogo contra o Node.

## Comandos de referência

```powershell
# em packages/backend
npm ci
npm run lint
npm run typecheck
npm run test
npm run build

# contrato, com o backend no ar
$env:API_BASE_URL = "http://localhost:8000"
pytest contract_tests -q
```

## Critérios de pronto da missão

- `contract_tests` roda contra o Node final com 0 failed/0 skipped e passou igual no Django baseline.
- Vitest unit + integração verdes; todos os 129 testes Django mapeados; lint/typecheck/build limpos.
- Cross-compat JWT/PBKDF2 validada bidirecionalmente antes do swap.
- Quirks preservados, nenhuma rota nova, frontend inalterado.
- Docker dev/prod Node 22 sem Python em runtime; `/healthz/` 200; seed idempotente.
- Django removido; `contract_tests` e fixture preservados; CI/CD atualizados.
- ADR 0002, GLOSSARY e docs atualizados; graphify regenerado; Jira/KB sincronizados.
- Nada de push/PR/merge sem pedido; commits com prefixo `DJR-178` revisados.
