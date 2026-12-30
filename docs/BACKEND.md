# Backend - Node.js + TypeScript

> Referencia para trabalho no backend. Para visao geral, ver [../CLAUDE.md](../CLAUDE.md).
> A API foi migrada do Django com paridade estrita do contrato HTTP. O motivo e as consequencias
> estao no [ADR 0002](adr/0002-migracao-backend-node.md).

## Stack

| Pacote | Versao | Uso |
|--------|--------|-----|
| Node.js | 22 LTS | Runtime |
| TypeScript | 5.9 | Linguagem, em modo `strict` |
| Express | 5.2 | HTTP |
| Prisma | 6.19 | Acesso ao PostgreSQL (so cliente, sem migracoes) |
| Zod | 4.6 | Validacao de entrada |
| jose | 6.2 | JWT |
| Pino | 10.4 | Log em JSON |
| Vitest | 5.1 | Testes unitarios e de integracao |
| pytest | 7.4 | So a suite `contract_tests/`, que fala HTTP puro |

As versoes exatas estao em `packages/backend/package.json`.

## Estrutura

```text
packages/backend/
├── src/
│   ├── index.ts            # abre a porta e encerra com SIGTERM
│   ├── composition.ts      # liga as implementacoes aos servicos
│   ├── config.ts           # le e valida as variaveis de ambiente
│   ├── domain/             # regras e definicao dos cadastros, sem dependencias
│   ├── application/        # servicos e portas (interfaces)
│   ├── infrastructure/
│   │   ├── http/           # rotas, validacao, formato das respostas
│   │   │   └── drf/        # regras de formato herdadas do Django REST Framework
│   │   ├── persistence/    # repositorios Prisma, transacoes, carga inicial
│   │   ├── auth/           # hash de senha e assinatura JWT
│   │   └── logging/
│   └── scripts/seed.ts     # carga inicial de desenvolvimento
├── prisma/schema.prisma    # gerado do banco existente
├── db/schema.sql           # tabelas para banco novo (desenvolvimento, testes e CI)
├── fixtures/               # dados de exemplo
├── test/                   # Vitest: unit, integration, helpers, oracle
└── contract_tests/         # pytest, caixa-preta
```

## Camadas

```text
HTTP → infrastructure/http → application/services → application/ports ← infrastructure/persistence
                                      ↓
                                    domain
```

| Camada | Responsabilidade | Nao pode importar |
|--------|------------------|-------------------|
| `domain` | Definicao dos cadastros e regras puras | qualquer outra camada, Express, Prisma, Zod |
| `application` | Casos de uso, portas, transacoes | `infrastructure`, Express, Prisma |
| `infrastructure` | HTTP, banco, senha, token e log | - |

O ESLint bloqueia o import proibido (`eslint.config.js`).

## Cadastros

Cada cadastro e um objeto `EntityDefinition` (`domain/core/entity.ts`) com campos, filtros, busca e
ordenacao. `EntityService`, `PrismaEntityRepository` e `infrastructure/http/entities/` atendem todos a
partir dessa definicao.

| Arquivo | Cadastros |
|---------|-----------|
| `domain/core/principals.ts` | `Collaborator`, `Machine`, `Software` |
| `domain/core/dependents.ts` | `Email`, `Cellphone`, `Wifi`, `AntiVirus`, `Server`, `ServerAccess`, `ServerErpAccess`, `DataDestroyed`, `PenDrive` |

As relacoes N:N `CollaboratorSoftware` e `CollaboratorMachine` nao tem rota propria: sao alteradas por
`software_ids` e `machine_ids` do colaborador e por `collaborator_id` da maquina.

### Soft delete

`DELETE` grava `deleted_at` e nao apaga a linha. Os repositorios filtram os removidos. O valor de um campo
unico continua ocupado depois da remocao: recriar o registro com o mesmo valor devolve 500.

### Nomes na API e no banco

A lista usa nomes diferentes dos da escrita. O detalhe e a resposta de escrita usam os nomes do banco:

| Cadastro | Campo na lista | Origem |
|----------|-------------------|--------|
| Collaborator | `name`, `department`, `has_internet_access` | `full_name`, `office`, `perm_acess_internet` |
| Collaborator | `has_server_access`, `has_erp_access`, `has_cellphone`, `email` | existencia ou primeiro registro ativo da relacao |
| Machine | `machine_type`, `operational_system` | `type`, `operacional_system` |
| Machine | `encrypted` | `crypto_disk`, `crypto_usb` ou `crypto_memory_card` |
| Machine | `antivirus` | existe registro de antivirus do ano corrente, em UTC |
| Machine | `collaborator_id`, `collaborator_name` | vinculo ativo; tambem no detalhe |
| Software | `license_key`, `license_type`, `in_use` | `key`, `type_licence`, `on_use` |

### Regras com mais de uma tabela

- `CollaboratorService` cria colaborador, e-mails e vinculos em uma transacao. Na alteracao, `emails` e
  validado e ignorado; os vinculos so mudam quando a lista e enviada.
- Colaborador com `fired` verdadeiro fica sempre com `status` falso.
- `MachineService` trata o vinculo como 1:1: `collaborator_id` troca, `null` remove e campo ausente nao altera.
- Vinculo removido e reativado em vez de duplicado.

## Autenticacao

| Endpoint | Metodo | Acesso |
|----------|--------|--------|
| `/api/auth/login/` | POST | publico |
| `/api/auth/refresh/` | POST | publico |
| `/api/auth/logout/` | POST | publico |
| `/api/auth/me/` | GET | autenticado |
| `/api/auth/register/` | POST | `is_staff` |

JWT HS256 assinado com `SECRET_KEY`: acesso de 30 minutos e refresh de 1 dia, com rotacao e blacklist nas
tabelas `token_blacklist_*`. As senhas usam `pbkdf2_sha256`, no formato do Django. Tokens e senhas criados
pelo Django continuam validos.

Nao ha tela de administracao de usuarios. Alterar `is_staff`, `is_active` ou senha exige acesso ao banco.

## Relatorios

`GET /api/reports/` lista os relatorios e `POST /api/reports/<numero>/generate/` marca a geracao. A
exportacao em PDF e XLSX ainda nao existe: `?format=pdf` devolve 404.

| Rota | # | Nome | Query Principal |
|------|---|------|-----------------|
| `/api/reports/08/` | 08 | Lista de Contatos Internos | Collaborator + Email + Cellphone |
| `/api/reports/09/` | 09 | Lista de Computadores JDB | Machine (todos os campos) |
| `/api/reports/13/` | 13 | Usuarios de Dominio | Collaborator.domain_user + status |
| `/api/reports/15/` | 15 | Acesso Servidor de Arquivos | ServerAccess + Collaborator |
| `/api/reports/17/` | 17 | Permissao de Acesso a Internet | Collaborator.perm_acess_internet |
| `/api/reports/19/` | 19 | Licencas de Software | Software (licenca, quantidade, uso) |
| `/api/reports/20/` | 20 | Notebooks com Criptografia | Machine (crypto_*) filtrado notebooks |
| `/api/reports/21/` | 21 | Celulares Corporativos Ativados | Cellphone + Collaborator (status=True) |
| `/api/reports/22/` | 22 | Destruicao de Dados | DataDestroyed + Machine |
| `/api/reports/23/` | 23 | Acesso ao ERP | ServerErpAccess + Collaborator |
| `/api/reports/24/` | 24 | Lista de E-mails | Email + Collaborator |
| `/api/reports/25/` | 25 | Verificacao de Virus em Pendrives | PenDrive + Collaborator |
| `/api/reports/26/` | 26 | Padrao de Arquivos Antivirus | AntiVirus (updated mensais) + Machine |
| `/api/reports/28/` | 28 | Permissao de Uso de Software | CollaboratorSoftware + Collaborator + Software |
| `/api/reports/29/` | 29 | Atualizacoes de Seguranca | AntiVirus (check mensais) + Machine |
| `/api/reports/31/` | 31 | Verificacao de Antivirus | AntiVirus + Machine (scan mensal) |
| `/api/reports/33/` | 33 | Acesso WiFi | Wifi + Collaborator |
| `/api/reports/34/` | 34 | Troca de Senha WiFi | Wifi (protection, meses) |
| `/api/reports/35/` | 35 | Backup de Servidores | Server + Machine (backup_date) |
| `/api/reports/37/` | 37 | Usuarios de Dominio (detalhado) | Collaborator.domain_user |

## Configuracao

| Variavel | Padrao com `DEBUG=True` | Com `DEBUG=False` |
|----------|-------------------------|-------------------|
| `DEBUG` | `True` | - |
| `SECRET_KEY` | chave de desenvolvimento | obrigatoria |
| `DB_USER`, `DB_PASSWORD` | `admin` | obrigatorias |
| `DB_NAME`, `DB_HOST`, `DB_PORT` | `relatoriojapao`, `localhost`, `5432` | igual |
| `ALLOWED_HOSTS` | `localhost,127.0.0.1,backend` | igual |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:8080` | igual |
| `ACCESS_TOKEN_LIFETIME_MINUTES`, `REFRESH_TOKEN_LIFETIME_DAYS` | `30`, `1` | igual |
| `PORT`, `LOG_LEVEL` | `8000`, `info` | igual |

## Banco de dados

O schema esta congelado no estado da ultima migracao do Django (`core.0003`). O backend nao cria nem altera
tabelas, e `prisma migrate` nao deve ser usado. A forma de evoluir o schema sera decidida em outro ADR.

Em banco novo, as tabelas vem de `db/schema.sql`. O `docker-compose.yml` da raiz faz isso ao criar o volume.

`npm run seed` carrega `fixtures/sample_data.json` se as tabelas estiverem vazias e cria o usuario de
desenvolvimento se ele faltar. Com `DEBUG=False`, o comando recusa rodar.

## Testes

```bash
cd packages/backend
npm run lint
npm run typecheck
npm run test               # unitarios e integracao; precisa do PostgreSQL
npm run test:unit          # sem banco

# contrato, com o backend no ar e o banco semeado
pip install pytest==7.4.3
API_BASE_URL=http://localhost:8000 pytest contract_tests -q
```

- A integracao recria o banco `<DB_NAME>_test` a cada execucao. O banco de `DB_NAME` nao e alterado.
- `test/integration/http/oracle-parity.test.ts` repete 740 respostas gravadas do Django
  (`test/fixtures/oracle-catalog.json`) e exige o mesmo resultado. O arquivo nao pode mais ser recapturado
  sem o backend Django, que esta no historico do Git.
- A ordem de texto depende da `libc` do PostgreSQL. Use a imagem Debian (`postgres:16`), e nao a Alpine,
  para rodar os testes.
