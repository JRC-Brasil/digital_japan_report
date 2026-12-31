# Inventario do Contrato da API (estado atual)

Contrato observavel do backend Django que a migracao para Node.js deve preservar. Inclui comportamentos inesperados que tambem precisam ser mantidos no mesmo estado.

## Superficie de rotas

| Metodo | Rota | Auth | Resposta |
|--------|------|------|----------|
| GET | `/healthz/` | Publica | `200 {"status":"ok"}` (sem banco) |
| POST | `/api/auth/login/` | Publica | `200 {access, refresh}` ou `401` |
| POST | `/api/auth/refresh/` | Publica | `200 {access, refresh}` ou `401` |
| POST | `/api/auth/logout/` | Publica | `200` (invalida refresh) ou `401` |
| GET | `/api/auth/me/` | Bearer | `200 {id, username, email, is_staff}` ou `401` |
| POST | `/api/auth/register/` | Staff | `201 {id, username, email, is_staff}` ou `400`/`401`/`403` |
| GET/POST | `/api/{recurso}/` | Bearer | Envelope DRF / `201` |
| GET/PUT/PATCH/DELETE | `/api/{recurso}/{id}/` | Bearer | `200` / `204` / `404` / `405` |
| GET | `/api/dashboard/stats/` | Bearer | `200` com chaves fixas |
| GET | `/api/reports/` | Bearer | Envelope DRF (19 registros no seed) |
| POST | `/api/reports/{number}/generate/` | Bearer | `200 {status, last_generated}` ou `404` |
| GET | `/api/reports/{number}/?format=...` | Bearer | Ver secao Reports |

Recursos: `collaborators`, `machines`, `software`, `emails`, `cellphones`, `wifi`, `antivirus`, `servers`, `server-access`, `erp-access`, `data-destroyed`, `pen-drives`.

Total: 72 rotas CRUD + 5 auth + 1 dashboard + 3 reports + 1 healthz = 82 rotas (sem Django Admin, fora do escopo).

## Convencoes gerais

- Paginacao: `PageNumberPagination`, 20 itens por pagina, envelope `{count, next, previous, results}`.
- `?page=` fora do intervalo ou nao numerico retorna `404 {"detail": ...}`.
- Erros de validacao: `400` com dicionario `{campo: ["mensagem"]}`.
- Recurso inexistente: `404`; metodo nao permitido: `405`; sem token: `401`.
- Datas de calendario: `YYYY-MM-DD` puro; timestamps: ISO 8601.
- Soft delete: `DELETE` retorna `204`, preenche `deleted_at`, some das queries padrao e do detail (404). `all_objects` mantem o registro.
- FK com `on_delete=PROTECT`; unicidade de `CollaboratorMachine`/`CollaboratorSoftware` e parcial para registros ativos.
- `ServerAccess` e `ServerErpAccess` nao declaram `ordering` (paginacao sem ordenacao garantida).

## Recursos e filtros

| Recurso | Filtros | Search | Ordering |
|---------|---------|--------|----------|
| collaborators | status, fired, office, admin_privilege | full_name, domain_user | full_name e demais |
| machines | type, sold_out, crypto_disk | hostname, model, service_tag, ip | model e demais |
| software | type_licence, departament | software_name, key | software_name e demais |
| emails | collaborator | email | - |
| cellphones | collaborator, status | phone_number | - |
| wifi | collaborator, year | wifi_name | - |
| antivirus | machine, year | - | - |
| servers | machine, have_backup | - | - |
| server-access | collaborator | - | - |
| erp-access | collaborator | - | - |
| data-destroyed | machine | - | - |
| pen-drives | collaborator, have_virus | - | - |

## Contratos especificos

### Collaborator

- List/create usam aliases de contrato do frontend (`name` etc.); detail expoe os campos do modelo + `emails` e `cellphones` aninhados, sem `software_ids`/`machine_ids`.
- POST aceita `emails`, `software_ids` e `machine_ids` (nested create). PUT substitui vinculos N:N e **ignora `emails`** (comportamento atual).
- `full_name` e `domain_user` sao unicos globalmente: apos soft delete, recriar com o mesmo valor passa pelo serializer mas falha no banco com `IntegrityError` (500).

### Machine

- Campos computed `encrypted`, `antivirus` (registro `AntiVirus` do ano corrente via `timezone.now().year`), `collaborator_id` e `collaborator_name`.
- `collaborator_id`: omitido = no-op; `null` = remove vinculo.

### Software

- Aliases: `key -> license_key`, `type_licence -> license_type`, `on_use -> in_use`.

### Dashboard

Chaves exatas: `active_collaborators`, `total_collaborators`, `total_machines`, `total_software`, `pending_reports`, `total_reports`, `machines_without_encryption` (lista de hostnames).

### Reports

- `POST /api/reports/{number}/generate/`: `200 {status: "generated", last_generated}`; numero inexistente `404 {"detail": "Relatorio {number} nao encontrado."}`.
- `GET /api/reports/{number}/` sem `format`: `400 {"detail": "Use ?format=pdf or ?format=xlsx"}`.
- `GET /api/reports/{number}/?format=pdf|xlsx|csv`: o DRF usa `format` para negociacao de conteudo, nao encontra renderer e retorna `404 {"detail": "Nao encontrado."}` antes da view/permissao. O ramo `501` do `ReportExportView` nao e alcancavel por query param.

### Auth / JWT

- `simplejwt` HS256 com `SECRET_KEY`; claims `user_id` (inteiro), `token_type` (`access`/`refresh`), `jti`, `iat`, `exp`.
- Access: 30 minutos; refresh: 24 horas; rotacao de refresh e blacklist do token anterior.
- Senhas existentes: `pbkdf2_sha256$...` (formato Django).
- `register` e `IsAdminUser`; valida senha (minimo 8) e nao retorna `password`.

## Invariantes de banco

- Tabelas de auth do Django: `auth_user` e `token_blacklist_*` reutilizadas.
- Unique parciais de `CollaboratorMachine` e `CollaboratorSoftware` valem apenas com `deleted_at IS NULL`.
- Soft delete nao libera constraints unicas globais.
- Listagens de Machines e Collaborators nao tem N+1 (query count constante ao crescer linhas).
