# ADR 0002 — Backend em Node.js no lugar do Django

- **Status:** Aceito
- **Data:** 2026-12-30
- **Ticket:** DJR-178

## Contexto

O backend era um projeto Django 4.2 com Django REST Framework (DRF). A migração para Node.js e TypeScript
foi preparada na spec 004, que criou uma suíte de contrato HTTP capaz de rodar contra qualquer backend.

O frontend, o banco e os usuários já existiam. Uma reescrita que mudasse a API, o schema ou o formato das
senhas exigiria alterar tudo ao mesmo tempo.

## Decisão

Reescrever a API em Node.js 22, TypeScript, Express e Prisma, com **paridade estrita**: mesmas rotas, campos,
status e mensagens, incluindo comportamentos que parecem defeitos. Correções ficam para tickets próprios.

- **Banco:** o schema existente é reutilizado e fica congelado. O Prisma é só cliente; não há migrações.
- **Autenticação:** JWT, blacklist e hash de senha compatíveis com o `simplejwt` e o Django, nos dois sentidos.
- **Erros:** formato do DRF (`{"detail": ...}` e `{campo: [mensagens]}`). Erro inesperado devolve 500 em JSON.
- **Camadas:** `domain`, `application` e `infrastructure`, com a direção dos imports verificada pelo ESLint.
- **Prova de paridade:** 740 respostas gravadas do Django são repetidas contra o Node a cada execução dos
  testes, além dos 47 testes de contrato em pytest.
- **Fora do escopo:** Django Admin, página navegável do DRF e exportação de relatórios, que nunca existiu.

## Consequências

- O frontend não muda, e tokens e senhas continuam válidos depois da troca.
- As nove entidades dependentes (e-mail, celular, WiFi, antivírus, servidor, acessos, destruição de dados e
  pendrive) perdem a única tela que tinham, o Django Admin. Até o CRUD delas existir no frontend, só podem
  ser alteradas pela API.
- Administrar usuários (senha, `is_staff`, `is_active`) também dependia do Django Admin e passa a exigir
  acesso ao banco.
- Alterar tabelas exige decidir antes como o schema passa a evoluir, em outro ADR.
- As respostas gravadas do Django só podem ser recapturadas recuperando o código antigo no histórico do Git.
- Há diferenças aceitas em casos de borda, como páginas HTML de erro que viram JSON. A lista está no
  [handoff da spec 005](../../specs/005-migracao-backend-node/handoff.md#diferenças-aceitas-no-node).

## Alternativas consideradas

- **Manter o Django:** sem custo de migração, mas contraria a decisão de padronizar em TypeScript.
- **Corrigir os defeitos durante a migração:** menos código estranho, mas uma diferença entre os backends
  deixaria de indicar erro de migração.
- **Migrar com Prisma Migrate:** daria um caminho para evoluir o schema, mas alteraria o banco em uso no
  mesmo passo em que o código muda.
