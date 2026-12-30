# Infraestrutura - Docker, Deploy, Troubleshooting

> Referencia para Docker, deploy e problemas comuns. Para visao geral, ver [../CLAUDE.md](../CLAUDE.md).

## Ambientes

| Ambiente | Compose | Descricao |
|----------|---------|-----------|
| Desenvolvimento | `docker-compose.yml` (raiz) | Local: Node com recarga + Vite dev + Postgres (ver abaixo) |
| Staging | `infra/staging/docker-compose.yml` | `djr.jrcbrasil.net` no host kratos, via GitHub Actions (CI/CD). Ver [infra/staging/README.md](../infra/staging/README.md) |

O staging usa imagens de producao (Node + nginx) publicadas no GHCR e e entregue
por um runner self-hosted. Pipeline em `.github/workflows/{ci,cd-staging}.yml`.

## Fluxo de branches

O mesmo fluxo dos outros projetos da JRC Brasil, adotado aqui em 2026-12-21:

```text
branch de trabalho  →  develop  →  staging  →  main
                                      ↓          ↓
                                 cd-staging   produção (ainda não existe)
```

| Branch | Papel | Ambiente |
|--------|-------|----------|
| `develop` | Integração. É a branch default e a base de toda branch de trabalho e de todo PR | Nenhum: o merge não faz deploy |
| `staging` | Homologação. Recebe só o PR `develop → staging` | `djr.jrcbrasil.net`, pelo `cd-staging.yml` |
| `main` | O que vai para produção. Recebe só o PR `staging → main`, depois do teste em staging | A decidir: não há ambiente nem workflow de produção |

- **Toda mudança entra por PR.** O ruleset "Require PR on develop, staging and main" bloqueia o
  push direto nas três; só o papel `admin` do repositório passa por ele.
- **Promova com merge commit, nunca com squash ou rebase.** Eles recriam os commits com outro SHA, as
  branches divergem e a promoção seguinte mostra de novo o que já foi promovido.
- **Correção urgente** que entrar direto em `staging` ou `main` precisa voltar para `develop` por PR,
  senão a próxima promoção não a contém.

## Containers

| Container | Imagem | Porta | Descricao |
|-----------|--------|-------|-----------|
| `db` | postgres:13.5 | 5432 | Banco de dados PostgreSQL |
| `backend` | Node 22 + Express | 8000 | API REST |
| `frontend` | Node 18 (dev) / nginx (prod) | 8080 (dev) / 80 (prod) | React SPA |

## Variaveis de Ambiente (.env)

Template completo para a raiz do projeto:

```env
# Backend
SECRET_KEY=sua-secret-key-aqui-mude-em-producao
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1,backend

# Database
DB_NAME=relatoriojapao
DB_USER=admin
DB_PASSWORD=admin
DB_HOST=db
DB_PORT=5432

# PostgreSQL container
POSTGRES_DB=relatoriojapao
POSTGRES_USER=admin
POSTGRES_PASSWORD=admin

# CORS
CORS_ALLOWED_ORIGINS=http://localhost:8080

# JWT
ACCESS_TOKEN_LIFETIME_MINUTES=30
REFRESH_TOKEN_LIFETIME_DAYS=1

# Frontend
VITE_API_URL=http://localhost:8000/api
```

> **IMPORTANTE:** Nunca commite o `.env` real. Mantenha um `.env.example` no repositorio.

## docker-compose.yml (desenvolvimento)

```yaml
version: '3.8'

services:
  db:
    image: postgres:13.5
    environment:
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
      # So roda quando o volume e criado: cria as tabelas em banco novo.
      - ./packages/backend/db/schema.sql:/docker-entrypoint-initdb.d/schema.sql:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER}"]
      interval: 5s
      timeout: 5s
      retries: 5

  backend:
    build: ./packages/backend
    ports:
      - "8000:8000"
    volumes:
      # So src/: node_modules vem da imagem. Mudou dependencia, rode com --build.
      - ./packages/backend/src:/app/src
    depends_on:
      db:
        condition: service_healthy
    env_file:
      - .env

  frontend:
    build:
      context: ./packages/frontend
      dockerfile: Dockerfile
    ports:
      - "8080:8080"
    volumes:
      - ./packages/frontend/src:/app/src
    depends_on:
      - backend
    environment:
      - VITE_API_URL=http://localhost:8000/api

volumes:
  postgres_data:
```

## docker-compose.prod.yml (producao)

```yaml
version: '3.8'

services:
  db:
    image: postgres:13.5
    environment:
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: always

  backend:
    build:
      context: ./packages/backend
      dockerfile: Dockerfile.prod
    depends_on:
      - db
    env_file:
      - .env
    environment:
      - DEBUG=False
    restart: always

  frontend:
    build:
      context: ./packages/frontend
      dockerfile: Dockerfile.prod
    ports:
      - "80:80"
    depends_on:
      - backend
    restart: always

volumes:
  postgres_data:
```

## Dockerfiles

### Backend

| Arquivo | Uso |
|---------|-----|
| `packages/backend/Dockerfile` | Desenvolvimento: carga inicial e servidor que recarrega quando `src/` muda |
| `packages/backend/Dockerfile.prod` | Staging e producao: so o codigo compilado, usuario `node`, healthcheck em `/healthz/` |

As duas imagens instalam o OpenSSL, exigido pelo Prisma e ausente na `node:22-slim`.

### Frontend - Dev (packages/frontend/Dockerfile)

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

EXPOSE 8080

CMD ["npm", "run", "dev"]
```

### Frontend - Prod (packages/frontend/Dockerfile.prod)

```dockerfile
# Build stage
FROM node:18-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# Production stage
FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
```

## nginx.conf (packages/frontend/nginx.conf)

```nginx
server {
    listen 80;
    server_name localhost;

    root /usr/share/nginx/html;
    index index.html;

    # SPA fallback - todas as rotas redirecionam para index.html
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Proxy reverso para a API
    location /api/ {
        proxy_pass http://backend:8000/api/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Cache de assets estaticos
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

## Comandos Docker Uteis

```bash
# Subir todos os servicos
docker-compose up --build

# Subir em background
docker-compose up -d

# Ver logs
docker-compose logs -f backend
docker-compose logs -f frontend

# Parar tudo
docker-compose down

# Parar e remover volumes (CUIDADO: apaga dados do banco)
docker-compose down -v

# Rebuild de um servico especifico
docker-compose build backend
docker-compose up -d backend

# Executar comando no container backend
docker-compose exec backend npm run seed
docker-compose exec backend sh

# Producao
docker-compose -f docker-compose.prod.yml up --build -d
```

## Comandos de Banco

```bash
# Dados de exemplo e usuario de desenvolvimento (so grava o que falta; exige DEBUG=True)
docker-compose exec backend npm run seed

# Acesso direto ao PostgreSQL
docker-compose exec db psql -U admin -d relatoriojapao

# Banco novo, com tabelas e dados de exemplo (CUIDADO: apaga os dados)
docker-compose down -v && docker-compose up -d
```

O backend nao aplica migracoes: o schema esta congelado
([ADR 0002](adr/0002-migracao-backend-node.md)). Um banco usado com o Django continua valendo, desde que
tenha todas as migracoes aplicadas (`core.0003` e a ultima).

## Testes e contrato

```bash
cd packages/backend
npm run test

# Contrato HTTP contra o backend no ar
pip install pytest==7.4.3
API_BASE_URL=http://localhost:8000 pytest contract_tests -q
```

- `contract_tests/` e pulada quando `API_BASE_URL` nao esta definida. O CI falha se algum teste for pulado.
- Credenciais padrao da suite: `admin` / `admin123` (carga de desenvolvimento), trocadas por `CONTRACT_USERNAME` e `CONTRACT_PASSWORD`.
- A suite assume o banco semeado (`fixtures/sample_data.json`): 19 relatorios, 5 colaboradores, 5 maquinas e 5 softwares.
- O CI usa `postgres:16` (Debian), e nao Alpine: a ordem de texto muda com a `libc`, e os testes comparam
  com respostas gravadas na ordem da glibc. O staging usa Alpine, entao la a ordem de texto e outra, como ja
  era com o Django.

## Troubleshooting

### Conexao com banco de dados

**Erro:** `Can't reach database server`

**Causas e solucoes:**
1. Container `db` nao iniciou - verificar `docker-compose logs db`
2. `DB_HOST` errado - dentro do Docker deve ser `db` (nome do servico), fora deve ser `localhost`
3. Banco nao esta pronto - o `healthcheck` do docker-compose deve resolver, mas se persistir, aguardar alguns segundos apos `docker-compose up`

### CORS

**Erro:** `Access to XMLHttpRequest blocked by CORS policy`

**Checklist:**
1. `CORS_ALLOWED_ORIGINS` inclui a origem exata do frontend, como `http://localhost:8080`?
2. Frontend esta usando a URL correta da API (sem barra dupla `//api`)?

### Tabela inexistente

**Erro:** `relation "core_collaborator" does not exist`

O volume do banco foi criado sem as tabelas. Aplique o schema:

```bash
docker-compose exec -T db psql -U admin -d relatoriojapao < packages/backend/db/schema.sql
```

### JWT / Autenticacao

**Erro:** `401 Unauthorized` em todas as requisicoes

**Checklist:**
1. Token esta sendo enviado no header `Authorization: Bearer <token>`?
2. Token nao expirou? (access = 30 min)
3. `SECRET_KEY` mudou? Tokens assinados com a chave anterior deixam de valer.
4. Axios interceptor esta configurado corretamente?

### Frontend nao carrega

**Erro:** Pagina em branco ou erro 404

**Checklist (producao com nginx):**
1. `nginx.conf` tem `try_files $uri $uri/ /index.html`?
2. Build do React foi copiado para `/usr/share/nginx/html`?
3. `VITE_API_URL` foi definido antes do `npm run build`?

### Porta em uso

**Erro:** `Bind for 0.0.0.0:8000 failed: port is already allocated`

```bash
# Identificar processo usando a porta
lsof -i :8000
# ou no Windows
netstat -ano | findstr :8000

# Parar containers antigos
docker-compose down
```
