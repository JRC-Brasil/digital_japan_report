# Staging — djr.jrcbrasil.net

Ambiente de staging do Relatorio JRC, hospedado no host **kratos (192.168.0.6)**,
atras do **nginx-proxy + acme-companion** compartilhado (TLS Let's Encrypt automatico).

| Servico | URL / container | Imagem |
|---------|-----------------|--------|
| Frontend (SPA) | `https://djr.jrcbrasil.net` / `jrc-staging-djr-frontend` | `ghcr.io/jrc-brasil/relatorio-japao-frontend` |
| Backend (API) | `https://api.djr.jrcbrasil.net` / `jrc-staging-djr-backend` | `ghcr.io/jrc-brasil/relatorio-japao-backend` |
| Banco | interno `postgres-djr:5432` / `jrc-staging-djr-postgres` | `postgres:16-alpine` |
| Runner CI/CD | `jrc-staging-djr-runner` (label `staging`) | `myoung34/github-runner` (custom) |

## Pipeline

- **CI** (`.github/workflows/ci.yml`): PR para `develop`/`staging`/`main` e push para `main` — lint, build e testes (Vitest e contrato HTTP no backend, Vitest no frontend).
- **CD** (`.github/workflows/cd-staging.yml`): push para `staging` (na pratica, o merge do PR `develop -> staging`) — gate (CI) -> build/push GHCR -> deploy no runner self-hosted (smoke, rollback).

## Pre-requisitos (uma vez)

1. **DNS**: `djr.jrcbrasil.net` e `api.djr.jrcbrasil.net` -> `177.124.232.146` (A records).
2. **PAT** (web UI; `gh` nao cunha PAT): escopo `repo` (ou fine-grained 1-repo com `Administration:R/W` + `Actions`) para `JRC-Brasil/digital_service_report`.
3. **GitHub** (repo): secrets `POSTGRES_DJR_PASSWORD`, `DJANGO_SECRET_KEY`; variables `NGINX_PROXY_NETWORK=nginx-proxy_default`, `VITE_API_URL=https://api.djr.jrcbrasil.net/api`.

## Bring-up do runner (uma vez, no host)

```bash
# no host kratos
git clone https://github.com/JRC-Brasil/digital_service_report /opt/jrc/relatorio_japao
cd /opt/jrc/relatorio_japao && git checkout staging
cd infra/staging

# .env PERSISTENTE do host (chmod 600) — vive so aqui, nunca no git nem em GH secret
cat > .env <<'EOF'
IMAGE_TAG=latest
NGINX_PROXY_NETWORK=nginx-proxy_default
POSTGRES_DJR_PASSWORD=<senha-do-banco>
DJANGO_SECRET_KEY=<secret-key>   # nome mantido da epoca do Django
RUNNER_ACCESS_TOKEN=<PAT>
EOF
chmod 600 .env

docker compose up -d --build runner     # registra o runner (label staging)
gh api repos/JRC-Brasil/digital_service_report/actions/runners --jq '.runners[]|{name,status,labels:[.labels[].name]}'
```

> O `RUNNER_ACCESS_TOKEN` (PAT) e duravel: a imagem `myoung34` gera um registration
> token fresco a cada start (cicd §7 — sem o crashloop de token estatico de 1h).

## Operacao

```bash
cd /opt/jrc/relatorio_japao/infra/staging

# Banco novo (so se o volume djr-pgdata for recriado): criar as tabelas
docker compose --env-file .env exec -T postgres-djr psql -U relatorio_japao -d relatorio_japao \
  < ../../packages/backend/db/schema.sql

# Banco novo: primeiro usuario administrador (os demais, por POST /api/auth/register/)
read -rs ADMIN_PASSWORD && export ADMIN_PASSWORD
HASH=$(docker compose --env-file .env exec -T -e ADMIN_PASSWORD backend node -e "
  import('/app/dist/infrastructure/auth/django-password-hasher.js')
    .then(({ DjangoPasswordHasher }) => new DjangoPasswordHasher().hash(process.env.ADMIN_PASSWORD))
    .then(console.log)")
docker compose --env-file .env exec -T postgres-djr psql -U relatorio_japao -d relatorio_japao -v hash="$HASH" <<'SQL'
INSERT INTO auth_user (username, email, password, first_name, last_name, is_active, is_staff, is_superuser, date_joined)
VALUES ('admin', '', :'hash', '', '', true, true, true, now());
SQL

# Logs / estado
docker compose --env-file .env ps
docker logs --tail 50 jrc-staging-djr-backend

# Rollback manual para uma tag anterior
export IMAGE_TAG=sha-<sha7-anterior>
docker compose --env-file .env pull backend frontend && docker compose --env-file .env up -d backend frontend
```

## Troca do Django pelo Node

- O CD nao roda mais `migrate`. Antes do primeiro deploy do Node, o banco precisa ter todas as migracoes do
  Django: `SELECT name FROM django_migrations WHERE app = 'core' ORDER BY id DESC LIMIT 1` deve devolver
  `0003_alter_collaborator_date_fired_and_more`.
- Tokens e senhas existentes continuam validos, porque a chave e as tabelas sao as mesmas.
- O rollback automatico para a imagem Django funciona: o schema nao muda.
- `/admin/` deixa de existir.

## Migracao para JRC-Brasil (feita)

O repo saiu de `ChewieSoft/relatorio_japao` e foi para `JRC-Brasil/digital_service_report`.
Em 2026-12-18 ele continuava **publico**. O GitHub redireciona a URL antiga para git e API,
e o registro do runner foi junto para o repo novo. Mesmo assim, dois pontos precisaram mudar:

- **`REPO_URL` do runner** (`docker-compose.yml`): o redirect nao vale para o registro. Com a
  URL antiga, o `config.sh` toma 404 em `POST /actions/runner-registration` e o container
  entra em crashloop.
- **Owner das imagens GHCR**: o CD calcula a imagem a partir de `github.repository_owner`
  e passou a publicar em `ghcr.io/jrc-brasil/...`. O compose precisa puxar do mesmo lugar.
  Pacotes GHCR nascem privados; o deploy faz login com o `GITHUB_TOKEN` do proprio repo.

No host, o clone em `/opt/jrc/relatorio_japao` foi mantido com o nome antigo e teve o remote
trocado (`git remote set-url origin https://github.com/JRC-Brasil/digital_service_report.git`).
Depois de mudar o runner (compose ou `runner/Dockerfile`), recrie so ele:
`docker compose build runner && docker compose up -d --force-recreate --no-deps runner`.

Se o repo virar **privado**, os jobs `ubuntu-latest` do CD passam a contar na cota de Actions
da organizacao. Nesse caso, mova `gate` e os builds para o runner self-hosted ou faca o deploy
fora do Actions.
