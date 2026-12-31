import { AUTH_DETAIL_SCENARIOS } from './auth-scenarios.js';
import { PRINCIPAL_SCENARIOS } from './principal-scenarios.js';
import { RESOURCE_SCENARIOS } from './resource-scenarios.js';

/** Identidade usada no header Authorization de um cenário. */
export type Identity = 'anonymous' | 'admin' | 'common' | 'invalid';

/** Requisição que revela um comportamento de borda da API. */
export interface Scenario {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  readonly identity?: Identity;
  /** Corpo JSON. `{refresh}` e `{access}` são trocados pelos tokens guardados. */
  readonly body?: unknown;
  /** Corpo enviado sem serialização, para testar JSON inválido. */
  readonly rawBody?: string;
  readonly headers?: Readonly<Record<string, string>>;
  /** Guarda o refresh token da resposta para os cenários seguintes. */
  readonly keepRefresh?: boolean;
}

const COLLABORATOR = {
  full_name: 'Oraculo Um',
  domain_user: 'oraculo.um',
  date_hired: '2024-03-10',
  office: 'TI',
};

const MACHINE = {
  model: 'Oraculo M1',
  type: 'notebook',
  service_tag: 'ORACULO1',
  operacional_system: 'Windows 11',
  ram_memory: '16GB',
  disk_memory: '512GB',
  ip: '10.99.0.1',
  mac_address: '0A:99:00:00:00:01',
  administrator: 'TI',
  cod_jdb: 'JDB1',
  date_purchase: '2024-01-15',
};

const SOFTWARE = {
  key: 'ORACULO-KEY',
  type_licence: 'perpetual',
  last_purchase_date: '2024-02-01',
  departament: 'TI',
};

const EMAIL = { email: 'um@oraculo.test', email_creation: '2024-03-10T12:00:00Z' };

/** Rotas, métodos e negociação de conteúdo. */
const HTTP_SCENARIOS: readonly Scenario[] = [
  { name: 'healthz', method: 'GET', path: '/healthz/' },
  { name: 'healthz por POST', method: 'POST', path: '/healthz/' },
  { name: 'healthz sem barra final', method: 'GET', path: '/healthz' },
  { name: 'rota desconhecida', method: 'GET', path: '/api/nao-existe/', identity: 'admin' },
  { name: 'raiz da API sem token', method: 'GET', path: '/api/' },
  { name: 'raiz da API', method: 'GET', path: '/api/', identity: 'admin' },
  { name: 'lista sem barra final', method: 'GET', path: '/api/wifi', identity: 'admin' },
  { name: 'POST sem barra final', method: 'POST', path: '/api/wifi', identity: 'admin', body: {} },
  { name: 'Host não permitido', method: 'GET', path: '/healthz/', headers: { Host: 'invasor.test' } },
  { name: 'lista sem token', method: 'GET', path: '/api/wifi/' },
  { name: 'lista com token inválido', method: 'GET', path: '/api/wifi/', identity: 'invalid' },
  { name: 'Authorization com esquema Basic', method: 'GET', path: '/api/wifi/', headers: { Authorization: 'Basic abc' } },
  { name: 'Authorization Bearer sem token', method: 'GET', path: '/api/wifi/', headers: { Authorization: 'Bearer' } },
  { name: 'Authorization Bearer com espaço extra', method: 'GET', path: '/api/wifi/', headers: { Authorization: 'Bearer a b' } },
  { name: 'DELETE na coleção', method: 'DELETE', path: '/api/wifi/', identity: 'admin' },
  { name: 'DELETE na coleção sem token', method: 'DELETE', path: '/api/wifi/' },
  { name: 'POST no detalhe', method: 'POST', path: '/api/wifi/1/', identity: 'admin', body: {} },
  { name: 'GET no login', method: 'GET', path: '/api/auth/login/' },
  { name: 'POST no dashboard', method: 'POST', path: '/api/dashboard/stats/', identity: 'admin', body: {} },
  { name: 'OPTIONS na coleção', method: 'OPTIONS', path: '/api/server-access/', identity: 'admin' },
  { name: 'HEAD na coleção', method: 'HEAD', path: '/api/wifi/', identity: 'admin' },
  { name: 'format=json', method: 'GET', path: '/api/wifi/?format=json', identity: 'admin' },
  { name: 'format=api', method: 'GET', path: '/api/wifi/?format=api', identity: 'admin' },
  { name: 'format inválido', method: 'GET', path: '/api/wifi/?format=xml', identity: 'admin' },
  { name: 'format inválido sem token', method: 'GET', path: '/api/wifi/?format=xml' },
  { name: 'Accept não suportado', method: 'GET', path: '/api/wifi/', identity: 'admin', headers: { Accept: 'application/pdf' } },
  { name: 'preflight CORS permitido', method: 'OPTIONS', path: '/api/wifi/', headers: { Origin: 'http://localhost:8080', 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization' } },
  { name: 'preflight CORS recusado', method: 'OPTIONS', path: '/api/wifi/', headers: { Origin: 'http://invasor.test', 'Access-Control-Request-Method': 'GET' } },
  { name: 'GET com Origin permitida', method: 'GET', path: '/healthz/', headers: { Origin: 'http://localhost:8080' } },
];

/** Login, refresh, logout, usuário logado e registro. */
const AUTH_SCENARIOS: readonly Scenario[] = [
  { name: 'login vazio', method: 'POST', path: '/api/auth/login/', body: {} },
  { name: 'login em branco', method: 'POST', path: '/api/auth/login/', body: { username: '', password: null } },
  { name: 'login com senha errada', method: 'POST', path: '/api/auth/login/', body: { username: 'admin', password: 'errada' } },
  { name: 'login com JSON inválido', method: 'POST', path: '/api/auth/login/', rawBody: '{"username":' },
  { name: 'login com lista', method: 'POST', path: '/api/auth/login/', body: [] },
  { name: 'login com tipo de mídia não suportado', method: 'POST', path: '/api/auth/login/', rawBody: 'x', headers: { 'Content-Type': 'text/plain' } },
  { name: 'login por formulário', method: 'POST', path: '/api/auth/login/', rawBody: 'username=admin&password=errada', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
  { name: 'login válido', method: 'POST', path: '/api/auth/login/', body: { username: 'admin', password: 'admin123' }, keepRefresh: true },
  { name: 'usuário logado', method: 'GET', path: '/api/auth/me/', identity: 'admin' },
  { name: 'refresh vazio', method: 'POST', path: '/api/auth/refresh/', body: {} },
  { name: 'refresh inválido', method: 'POST', path: '/api/auth/refresh/', body: { refresh: 'invalido' } },
  { name: 'refresh válido', method: 'POST', path: '/api/auth/refresh/', body: { refresh: '{refresh}' } },
  { name: 'refresh reutilizado', method: 'POST', path: '/api/auth/refresh/', body: { refresh: '{refresh}' } },
  { name: 'refresh usado como access', method: 'GET', path: '/api/auth/me/', headers: { Authorization: 'Bearer {refresh}' } },
  { name: 'login antes do logout', method: 'POST', path: '/api/auth/login/', body: { username: 'admin', password: 'admin123' }, keepRefresh: true },
  { name: 'logout válido', method: 'POST', path: '/api/auth/logout/', body: { refresh: '{refresh}' } },
  { name: 'logout repetido', method: 'POST', path: '/api/auth/logout/', body: { refresh: '{refresh}' } },
  { name: 'logout vazio', method: 'POST', path: '/api/auth/logout/', body: {} },
  { name: 'refresh após logout', method: 'POST', path: '/api/auth/refresh/', body: { refresh: '{refresh}' } },
  { name: 'registro sem token', method: 'POST', path: '/api/auth/register/', body: {} },
  { name: 'registro por usuário comum', method: 'POST', path: '/api/auth/register/', identity: 'common', body: {} },
  { name: 'registro vazio', method: 'POST', path: '/api/auth/register/', identity: 'admin', body: {} },
  { name: 'registro inválido', method: 'POST', path: '/api/auth/register/', identity: 'admin', body: { username: 'com espaço', email: 'x', password: 'curta' } },
  { name: 'registro duplicado', method: 'POST', path: '/api/auth/register/', identity: 'admin', body: { username: 'admin', password: 'senha-longa-1' } },
  { name: 'registro válido', method: 'POST', path: '/api/auth/register/', identity: 'admin', body: { username: 'registrado', password: 'senha-longa-1' } },
];

/** Relatórios e dashboard. */
const REPORT_SCENARIOS: readonly Scenario[] = [
  { name: 'dashboard', method: 'GET', path: '/api/dashboard/stats/', identity: 'admin' },
  { name: 'relatórios', method: 'GET', path: '/api/reports/', identity: 'admin' },
  { name: 'gerar relatório', method: 'POST', path: '/api/reports/08/generate/', identity: 'admin' },
  { name: 'gerar relatório inexistente', method: 'POST', path: '/api/reports/99/generate/', identity: 'admin' },
  { name: 'exportar sem format', method: 'GET', path: '/api/reports/08/', identity: 'admin' },
  { name: 'exportar relatório inexistente', method: 'GET', path: '/api/reports/zzz/', identity: 'admin' },
  { name: 'exportar format=json', method: 'GET', path: '/api/reports/08/?format=json', identity: 'admin' },
  { name: 'exportar format=pdf', method: 'GET', path: '/api/reports/08/?format=pdf', identity: 'admin' },
  { name: 'exportar format=pdf sem token', method: 'GET', path: '/api/reports/08/?format=pdf' },
  { name: 'exportar format vazio', method: 'GET', path: '/api/reports/08/?format=', identity: 'admin' },
  { name: 'exportar sem token', method: 'GET', path: '/api/reports/08/' },
  { name: 'exportar por PUT', method: 'PUT', path: '/api/reports/08/', identity: 'admin', body: {} },
  { name: 'relatórios após geração', method: 'GET', path: '/api/reports/', identity: 'admin' },
  { name: 'relatórios sem token', method: 'GET', path: '/api/reports/' },
  { name: 'relatórios por POST', method: 'POST', path: '/api/reports/', identity: 'admin', body: {} },
  { name: 'relatórios sem barra final', method: 'GET', path: '/api/reports?page=1', identity: 'admin' },
  { name: 'relatórios por OPTIONS sem token', method: 'OPTIONS', path: '/api/reports/' },
  { name: 'relatórios por HEAD', method: 'HEAD', path: '/api/reports/', identity: 'admin' },
  ...[
    'ordering=-number', 'ordering=-name_jp,number', 'ordering=category,-id', 'ordering=status,number', 'ordering=foo',
    'ordering=--number', 'ordering=%20-number%20,', 'ordering=', 'ordering=-last_generated,number', 'ordering=constructor',
    'page=1', 'page=', 'page=2', 'page=last', 'page=%201', 'page=1.0', 'page=%2B1', 'page=0_1', 'page=-1', 'page=1e0',
    'page=99999999999999999999', 'page=1&page=2', 'search=%00', 'search=x', 'status=generated',
  ].map((query): Scenario => (
    { name: `relatórios com ${query}`, method: 'GET', path: `/api/reports/?${query}`, identity: 'admin' }
  )),
  { name: 'gerar com corpo inválido', method: 'POST', path: '/api/reports/09/generate/', identity: 'admin', rawBody: '{' },
  { name: 'gerar sem token', method: 'POST', path: '/api/reports/09/generate/' },
  { name: 'gerar por GET', method: 'GET', path: '/api/reports/09/generate/', identity: 'admin' },
  { name: 'gerar por GET sem barra final', method: 'GET', path: '/api/reports/09/generate', identity: 'admin' },
  ...['8', '080', 'a%20b', '%C3%A7', '<b>', 'a;b', 'a+b', 'a%3Fb', '%00'].map((number): Scenario => (
    { name: `gerar número ${number}`, method: 'POST', path: `/api/reports/${number}/generate/`, identity: 'admin' }
  )),
  { name: 'rota de relatório com barra dupla', method: 'GET', path: '/api/reports//', identity: 'admin' },
  { name: 'dashboard após geração', method: 'GET', path: '/api/dashboard/stats/', identity: 'common' },
  { name: 'dashboard sem token', method: 'GET', path: '/api/dashboard/stats/' },
  { name: 'dashboard por HEAD', method: 'HEAD', path: '/api/dashboard/stats/', identity: 'admin' },
  { name: 'raiz do dashboard', method: 'GET', path: '/api/dashboard/', identity: 'admin' },
];

/** Paginação, filtros, busca e ordenação. */
const LIST_SCENARIOS: readonly Scenario[] = [
  { name: 'lista de colaboradores', method: 'GET', path: '/api/collaborators/', identity: 'admin' },
  { name: 'lista de máquinas', method: 'GET', path: '/api/machines/', identity: 'admin' },
  { name: 'lista de software', method: 'GET', path: '/api/software/', identity: 'admin' },
  { name: 'lista de e-mails', method: 'GET', path: '/api/emails/', identity: 'admin' },
  { name: 'página fora do intervalo', method: 'GET', path: '/api/collaborators/?page=999', identity: 'admin' },
  { name: 'página não numérica', method: 'GET', path: '/api/collaborators/?page=abc', identity: 'admin' },
  { name: 'página zero', method: 'GET', path: '/api/collaborators/?page=0', identity: 'admin' },
  { name: 'última página', method: 'GET', path: '/api/collaborators/?page=last', identity: 'admin' },
  { name: 'filtro booleano true', method: 'GET', path: '/api/collaborators/?fired=true', identity: 'admin' },
  { name: 'filtro booleano 1', method: 'GET', path: '/api/collaborators/?fired=1', identity: 'admin' },
  { name: 'filtro booleano inválido', method: 'GET', path: '/api/collaborators/?fired=talvez', identity: 'admin' },
  { name: 'filtro FK inexistente', method: 'GET', path: '/api/emails/?collaborator=9999', identity: 'admin' },
  { name: 'filtro FK não numérico', method: 'GET', path: '/api/emails/?collaborator=abc', identity: 'admin' },
  { name: 'filtro inteiro não numérico', method: 'GET', path: '/api/wifi/?year=abc', identity: 'admin' },
  { name: 'busca com dois termos', method: 'GET', path: '/api/collaborators/?search=a%20e', identity: 'admin' },
  { name: 'busca com vírgula', method: 'GET', path: '/api/collaborators/?search=a,e', identity: 'admin' },
  { name: 'busca com caractere nulo', method: 'GET', path: '/api/collaborators/?search=%00', identity: 'admin' },
  { name: 'ordenação descendente', method: 'GET', path: '/api/collaborators/?ordering=-full_name', identity: 'admin' },
  { name: 'ordenação não permitida', method: 'GET', path: '/api/collaborators/?ordering=office', identity: 'admin' },
];

/** Escrita nas três entidades principais e em uma dependente. */
const WRITE_SCENARIOS: readonly Scenario[] = [
  { name: 'e-mail vazio', method: 'POST', path: '/api/emails/', identity: 'admin', body: {} },
  { name: 'e-mail com FK inexistente', method: 'POST', path: '/api/emails/', identity: 'admin', body: { ...EMAIL, collaborator: 9999 } },
  { name: 'e-mail com FK de tipo errado', method: 'POST', path: '/api/emails/', identity: 'admin', body: { ...EMAIL, collaborator: 'abc' } },
  { name: 'e-mail com data e hora inválida', method: 'POST', path: '/api/emails/', identity: 'admin', body: { ...EMAIL, collaborator: 1, email_creation: 'ontem' } },
  { name: 'e-mail com hora sem fuso', method: 'POST', path: '/api/emails/', identity: 'admin', body: { ...EMAIL, collaborator: 1, email_creation: '2024-03-10T12:00:00' } },
  { name: 'e-mail com microssegundos', method: 'POST', path: '/api/emails/', identity: 'admin', body: { ...EMAIL, collaborator: 1, email_creation: '2024-03-10T12:00:00.123456Z' } },
  { name: 'colaborador vazio', method: 'POST', path: '/api/collaborators/', identity: 'admin', body: {} },
  { name: 'colaborador com corpo em lista', method: 'POST', path: '/api/collaborators/', identity: 'admin', body: [] },
  { name: 'colaborador com tipos inválidos', method: 'POST', path: '/api/collaborators/', identity: 'admin', body: { full_name: null, domain_user: '   ', date_hired: '2024-03-10T00:00:00Z', office: 'x'.repeat(101), status: 'talvez', fired: null, software_ids: ['a'], machine_ids: 'x', emails: [{ email: '' }] } },
  { name: 'colaborador com data impossível', method: 'POST', path: '/api/collaborators/', identity: 'admin', body: { ...COLLABORATOR, date_hired: '2024-02-30' } },
  { name: 'colaborador com vínculo inexistente', method: 'POST', path: '/api/collaborators/', identity: 'admin', body: { ...COLLABORATOR, software_ids: [9999] } },
  { name: 'colaborador criado', method: 'POST', path: '/api/collaborators/', identity: 'admin', body: { ...COLLABORATOR, emails: [EMAIL], software_ids: [1], machine_ids: [1] } },
  { name: 'colaborador duplicado', method: 'POST', path: '/api/collaborators/', identity: 'admin', body: COLLABORATOR },
  { name: 'colaborador detalhado', method: 'GET', path: '/api/collaborators/{collaborator}/', identity: 'admin' },
  { name: 'colaborador desligado por PATCH', method: 'PATCH', path: '/api/collaborators/{collaborator}/', identity: 'admin', body: { fired: true } },
  { name: 'colaborador desligado não reativa', method: 'PATCH', path: '/api/collaborators/{collaborator}/', identity: 'admin', body: { status: true } },
  { name: 'colaborador com PUT parcial', method: 'PUT', path: '/api/collaborators/{collaborator}/', identity: 'admin', body: { office: 'RH' } },
  { name: 'colaborador com PUT completo', method: 'PUT', path: '/api/collaborators/{collaborator}/', identity: 'admin', body: { ...COLLABORATOR, emails: [], software_ids: [], id: 77 } },
  { name: 'colaborador inexistente', method: 'GET', path: '/api/collaborators/9999/', identity: 'admin' },
  { name: 'colaborador com id não numérico', method: 'GET', path: '/api/collaborators/abc/', identity: 'admin' },
  { name: 'máquina vazia', method: 'POST', path: '/api/machines/', identity: 'admin', body: {} },
  { name: 'máquina com colaborador inexistente', method: 'POST', path: '/api/machines/', identity: 'admin', body: { ...MACHINE, collaborator_id: 9999 } },
  { name: 'máquina com quantidade inválida', method: 'POST', path: '/api/machines/', identity: 'admin', body: { ...MACHINE, quantity: 'dois' } },
  { name: 'máquina com quantidade acima do limite', method: 'POST', path: '/api/machines/', identity: 'admin', body: { ...MACHINE, quantity: 2147483648 } },
  { name: 'máquina criada', method: 'POST', path: '/api/machines/', identity: 'admin', body: { ...MACHINE, collaborator_id: 1 } },
  { name: 'máquina duplicada', method: 'POST', path: '/api/machines/', identity: 'admin', body: MACHINE },
  { name: 'máquina detalhada', method: 'GET', path: '/api/machines/{machine}/', identity: 'admin' },
  { name: 'máquina sem vínculo', method: 'PATCH', path: '/api/machines/{machine}/', identity: 'admin', body: { collaborator_id: null } },
  { name: 'máquina detalhada sem vínculo', method: 'GET', path: '/api/machines/{machine}/', identity: 'admin' },
  { name: 'software vazio', method: 'POST', path: '/api/software/', identity: 'admin', body: {} },
  { name: 'software criado', method: 'POST', path: '/api/software/', identity: 'admin', body: SOFTWARE },
  { name: 'software detalhado', method: 'GET', path: '/api/software/1/', identity: 'admin' },
  { name: 'colaborador removido', method: 'DELETE', path: '/api/collaborators/{collaborator}/', identity: 'admin' },
  { name: 'colaborador removido some do detalhe', method: 'GET', path: '/api/collaborators/{collaborator}/', identity: 'admin' },
  { name: 'colaborador recriado após remoção', method: 'POST', path: '/api/collaborators/', identity: 'admin', body: COLLABORATOR },
  { name: 'e-mail com FK removida', method: 'POST', path: '/api/emails/', identity: 'admin', body: { ...EMAIL, collaborator: '{collaborator}' } },
];

/** Todos os cenários, na ordem em que devem rodar contra um banco recém-semeado. */
export const SCENARIOS: readonly Scenario[] = [
  ...HTTP_SCENARIOS,
  ...AUTH_SCENARIOS,
  ...AUTH_DETAIL_SCENARIOS,
  ...REPORT_SCENARIOS,
  ...LIST_SCENARIOS,
  ...RESOURCE_SCENARIOS,
  ...WRITE_SCENARIOS,
  ...PRINCIPAL_SCENARIOS,
];
