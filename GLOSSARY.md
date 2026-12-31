# Glossário

Termos do domínio e o nome de cada um no código e na API.

## Cadastros

| Termo | No código | Definição |
|-------|-----------|-----------|
| Colaborador | `Collaborator` | Pessoa que trabalha na JRC Brasil, com usuário de domínio e permissões de acesso |
| Máquina | `Machine` | Computador ou notebook, com service tag, IP, MAC e situação de criptografia |
| Software | `Software` | Licença de software comprada, com chave, tipo, quantidade e uso |
| E-mail | `Email` | Conta de e-mail corporativo de um colaborador |
| Celular | `Cellphone` | Celular corporativo de um colaborador |
| WiFi | `Wifi` | Acesso de um colaborador à rede sem fio, mês a mês, em um ano |
| Antivírus | `AntiVirus` | Atualização e verificação do antivírus de uma máquina, mês a mês, em um ano |
| Servidor | `Server` | Registro de backup de uma máquina que é servidor |
| Acesso a servidor | `ServerAccess` | Níveis de acesso de um colaborador ao servidor de arquivos |
| Acesso ao ERP | `ServerErpAccess` | Módulos do ERP liberados para um colaborador |
| Destruição de dados | `DataDestroyed` | Autorização e data da destruição dos dados de uma máquina |
| Pendrive | `PenDrive` | Verificação de vírus no pendrive de um colaborador |
| Relatório | `Report` | Um dos relatórios de auditoria exigidos pela matriz, identificado pelo número |

## Conceitos

| Termo | No código | Definição |
|-------|-----------|-----------|
| Cadastro principal | `principals.ts` | Colaborador, máquina ou software |
| Cadastro dependente | `dependents.ts` | Cadastro que pertence a um colaborador ou a uma máquina |
| Vínculo | `CollaboratorMachine`, `CollaboratorSoftware` | Ligação entre um colaborador e uma máquina ou um software |
| Desligado | `fired` | Colaborador que saiu da empresa. Fica sempre inativo |
| Ativo | `status` | Colaborador em atividade |
| Removido | `deleted_at` | Registro com soft delete: some da API, mas continua no banco |
| Data de calendário | `CalendarDate` | Dia sem hora nem fuso, no formato `AAAA-MM-DD` |
| Instante | `Timestamp` | Momento exato, com fuso |
| Paridade | `oracle-parity.test.ts` | Mesma resposta que o Django dava à mesma requisição |
| Catálogo | `oracle-catalog.json` | Respostas gravadas do Django, usadas para provar a paridade |
| Teste de contrato | `contract_tests/` | Teste que usa a API só por HTTP, sem conhecer o código |
