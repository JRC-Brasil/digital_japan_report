# Relatório JRC Brasil


## TRABALHO A4

### Documentação

> **Universidade Veiga de Almeida**
>
> Grupo: \
> Alan Dias Da Silva - 1240211268 \
> Eduardo Henrique Braga Da Silva - 1260115910 \
> Felipe Dumar Batista - 1230103387 \
> Gabriel Marques Dos Santos Silva - 1180104889 \
> Ian Roanito Pereira Da Costa - 1240210067 \
> Jorge Luis De Oliveira Ferrari - 1170103026 \
> Karla Vitoria Fonseca Ferreira - 1240206621 \
> Lucas Calvet Da Silva De Sousa - 1240112772 \
> Matheus Farias De Oliveira - 1240112040 \
> Matheus Oliveira Gomes - 1240205066 \
> Paulo Carvalho Vieira Junior - 1240211360 \
> Vinícius De Azevedo Lima E Souza - 1240201902

Sistema web de compliance de TI para a JRC Brasil — gera e gerencia relatórios de auditoria de segurança da informação exigidos anualmente pela matriz japonesa.

**Disciplina:** Laboratório de Desenvolvimento de Software \
**Documentação Final:** [Relatório JRC Brasil.pdf](./.github/Relatório_JRC_Brasil.pdf)

<div style="text-align: center;">
    <a href="./.github/Relatório_JRC_Brasil.pdf">
        <img src="./.github/Pagina1.jpg" width="250" alt="Relatório JRC Brasil">
    </a>
</div>

### Vídeo de apresentação 

- [Apresentação do trabalho da matéria LABORATORIO DE DESENVOLVIMENTO DE SOFTWARE](https://youtu.be/rpEbIj-vLNQ)

- [Apresentação do trabalho da matéria LABORATORIO DE DESENVOLVIMENTO DE SOFTWARE (versão 2)](https://youtu.be/7hivnteAXCE)

---

## Problema

A JRC Brasil precisa enviar anualmente para a matriz no Japão uma série de relatórios sobre seus ativos de TI: computadores, usuários, licenças de software, acessos a servidores/ERP, antivírus, criptografia, celulares corporativos, entre outros. Hoje esse processo é manual e propenso a erros. Este sistema automatiza a geração desses relatórios a partir de um cadastro centralizado.

## Arquitetura

```text
React SPA (:8080)  <-->  Node REST API (:8000)  <-->  PostgreSQL (:5432)
```

| Camada | Tecnologia |
|--------|-----------|
| Backend | Node.js 22 + TypeScript + Express + Prisma |
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS + shadcn/ui |
| Autenticação | JWT (jose) |
| Banco de Dados | PostgreSQL |
| Deploy | Docker Compose (3 containers) |

## Estrutura do Projeto

```text
relatorio_japao/
├── README.md
├── CLAUDE.md
├── ANALISE.md                 # Analise das versões originais
├── PLANO_IMPLEMENTACAO.md     # Plano de 7 fases
├── docker-compose.yml
├── .env.example              # Variáveis de ambiente (copiar para .env)
├── docs/
│   ├── BACKEND.md             # Referência do backend Node
│   ├── FRONTEND.md            # Referência React SPA
│   └── INFRA.md               # Docker e deploy
└── packages/
    ├── backend/
    │   ├── src/                   # domain, application, infrastructure
    │   ├── prisma/                # Schema do Prisma (gerado do banco)
    │   ├── db/                    # schema.sql para banco novo
    │   ├── fixtures/              # Dados de exemplo
    │   ├── test/                  # Vitest: unitários e integração
    │   └── contract_tests/        # pytest: contrato HTTP
    └── frontend/
        └── src/
            ├── api/               # Cliente Axios + JWT
            ├── auth/              # AuthContext, ProtectedRoute
            ├── types/             # Interfaces TypeScript
            ├── hooks/             # React Query hooks
            ├── mocks/             # MSW (Mock Service Worker)
            ├── components/        # Componentes reutilizáveis
            └── pages/             # Páginas da aplicação
```

## Como Executar

### Início rápido (recomendado)

Um único comando sobe todo o sistema (db + backend + frontend) — não precisa configurar nada antes:

```bash
scripts/dev.sh
```

O script cuida de tudo: cria o `.env` a partir do `.env.example` se faltar, normaliza CRLF
(WSL/Windows), builda e sobe os 3 containers, **espera cada serviço ficar pronto** e mostra as URLs.

| Comando | O que faz |
|---------|-----------|
| `scripts/dev.sh` | build + sobe o stack (detached) e segue os logs |
| `scripts/dev.sh --no-build` | sobe sem reconstruir as imagens (mais rápido) |
| `scripts/dev.sh --logs` | apenas segue os logs do stack já em execução |
| `scripts/dev.sh --down` | para o stack (mantém os dados do banco) |
| `scripts/dev.sh --reset` | para o stack e **apaga** o volume do banco |
| `scripts/dev.sh -h` | ajuda |

No primeiro start, o PostgreSQL cria as tabelas de `packages/backend/db/schema.sql`. O entrypoint do
backend carrega dados de teste (53 objetos: colaboradores, máquinas, software, 19 relatórios) e cria o
superusuário de desenvolvimento.

**Acessos:**

| Serviço | URL | Login |
|---------|-----|-------|
| Frontend | `http://localhost:8080` | admin / admin123 |
| Backend API | `http://localhost:8000/api/` | Bearer token via login |
| PostgreSQL | `localhost:5432` | DB: relatoriojapao |

> **Nota:** As credenciais `admin / admin123` são apenas para desenvolvimento local. Em produção
> (`DEBUG=False`), `SECRET_KEY` e `DB_PASSWORD` são obrigatórios via `.env` — o servidor não inicia sem eles.

### Alternativa: Docker manual

Equivale ao `scripts/dev.sh`, mas sem os healthchecks e a criação automática do `.env`:

```bash
cp .env.example .env
docker compose up --build
```

### Alternativa: Sem Docker

**Backend:**

```bash
cd packages/backend
npm ci
npm run build
psql -h localhost -U admin -d relatoriojapao -f db/schema.sql  # só em banco novo
npm run seed
npm run dev
```

> Sem Docker, ajuste `DB_HOST=localhost` no `.env` (em vez de `db`).

**Frontend:**

```bash
cd packages/frontend
npm install
npm run dev
```

Acesse: `http://localhost:8080` — Login: admin / admin123

### MSW (mocks) é opt-in — backend real por padrão

Por padrão o frontend fala com o **backend real** (Node + PostgreSQL): os mocks do MSW
ficam **desligados**. Os handlers do MSW guardam dados apenas em memória, que somem ao
recarregar a página e **não persistem no banco** — por isso o MSW só liga quando pedido
explicitamente. Para desenvolver a UI sem backend, habilite o mock:

```bash
# No arquivo packages/frontend/.env:
VITE_ENABLE_MSW=true
```

> No Docker, o `docker-compose.yml` já define `VITE_ENABLE_MSW=false` no serviço `frontend`.

## Como Contribuir

O fluxo de branches é `develop` → `staging` → `main`, e toda mudança entra por pull request (PR):

| Branch | Para que serve |
|--------|----------------|
| `develop` | Branch padrão. É a base de toda branch de trabalho e de todo PR |
| `staging` | Testes em `djr.jrcbrasil.net`. Recebe só a promoção da `develop` |
| `main` | O que vai para produção. Recebe só a promoção da `staging` |

As promoções para `staging` e `main` são feitas pelo responsável pelo repositório.

Quem não tem permissão de escrita trabalha por fork. Faça o fork no GitHub e depois:

```bash
git clone https://github.com/<seu-usuario>/digital_service_report.git
cd digital_service_report
git remote add upstream https://github.com/JRC-Brasil/digital_service_report.git

# crie a branch sempre a partir da develop atualizada
git fetch upstream
git switch --no-track -c minha-alteracao upstream/develop

# faça os commits (mensagens em inglês) e envie para o seu fork
git push -u origin minha-alteracao
```

Antes de abrir o PR, rode os mesmos testes do CI:

```bash
# em packages/backend
npm run lint && npm run typecheck && npm run test && npm run build

# contrato HTTP, com o backend no ar e o banco semeado (pip install pytest==7.4.3)
API_BASE_URL=http://localhost:8000 pytest contract_tests -q

# em packages/frontend
npm run lint && npm run build && npm run test
```

A suíte `contract_tests/` fala HTTP puro contra `API_BASE_URL` e é pulada quando a variável não está definida. O CI define a variável e falha se algum teste for pulado.

Abra o PR para a `develop` de `JRC-Brasil/digital_service_report`. Se ainda não estiver pronto para
revisão, marque-o como rascunho (draft).

As convenções de código estão no [CLAUDE.md](CLAUDE.md), e os detalhes da promoção, em
[docs/INFRA.md](docs/INFRA.md#fluxo-de-branches).

## Domínio de Negócio

O sistema gerencia 3 entidades principais e 11 dependentes:

- **Collaborator** — funcionários da JRC (nome, domínio, status, permissões)
- **Machine** — computadores e notebooks (modelo, service tag, IP, MAC, criptografia)
- **Software** — licenças (nome, chave, tipo, uso)

A partir desses cadastros, são gerados **relatórios de auditoria** cobrindo: contatos internos, computadores, usuários de domínio, acesso a servidor/internet/ERP, licenças, criptografia, celulares, destruição de dados, emails, pendrives, antivírus, atualizações de segurança, WiFi e backup.

## Documentação

| Documento | Descrição |
|-----------|-----------|
| [ANALISE.md](ANALISE.md) | Análise das 2 versões originais (Node.js + Django) |
| [PLANO_IMPLEMENTACAO.md](PLANO_IMPLEMENTACAO.md) | 7 fases de implementação com checklists |
| [docs/BACKEND.md](docs/BACKEND.md) | Referência completa do backend Node |
| [docs/adr/0002-migracao-backend-node.md](docs/adr/0002-migracao-backend-node.md) | Decisão de migrar o backend de Django para Node.js |
| [GLOSSARY.md](GLOSSARY.md) | Termos do domínio |
| [docs/FRONTEND.md](docs/FRONTEND.md) | Referência completa do frontend React |
| [docs/INFRA.md](docs/INFRA.md) | Docker, deploy e troubleshooting |
| [ROADMAP.md](ROADMAP.md) | Estado atual, fases do projeto e como usar |
| [specs/004-migration-test-sensors](specs/004-migration-test-sensors) | Sensores de contrato usados na migração da API para Node.js |

## Contexto

Este projeto parte de duas implementações parciais pré-existentes (uma em Node.js/Express e outra em Django com templates) que estão sendo unificadas em uma arquitetura moderna de API REST + SPA. A análise completa das versões originais está em [ANALISE.md](ANALISE.md).
