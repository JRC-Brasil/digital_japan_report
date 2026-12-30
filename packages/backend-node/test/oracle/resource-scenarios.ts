import type { Scenario } from './scenarios.js';

const OWNER = { collaborator: 1 };
const DEVICE = { machine: 1 };
const INSTANT = '2024-03-10T12:00:00Z';

/** Cadastro dependente com um corpo mínimo, um completo e uma alteração. */
interface ResourceCase {
  readonly path: string;
  readonly minimal: Readonly<Record<string, unknown>>;
  readonly complete: Readonly<Record<string, unknown>>;
  readonly change: Readonly<Record<string, unknown>>;
}

/** Um caso por cadastro dependente. */
const RESOURCES: readonly ResourceCase[] = [
  {
    path: '/api/emails/',
    minimal: { ...OWNER, email: 'min@jrc.test', email_creation: INSTANT },
    complete: { ...OWNER, email: ' max@jrc.test ', remark: 'nota', email_creation: '2024-03-10T12:00:00.123456Z', until: '2025-01-01T00:00:00-03:00' },
    change: { remark: '' },
  },
  {
    path: '/api/cellphones/',
    minimal: { ...OWNER, model: 'M', operacional_system: 'Android', phone_number: '1' },
    complete: { collaborator: '2', model: 'N', operacional_system: 'iOS', phone_number: 5521, status: false, approved: true, have_password: true, first_sinc: 'hoje', device_id: 'D1' },
    change: { status: 'off' },
  },
  {
    path: '/api/wifi/',
    minimal: { ...OWNER, wifi_name: 'W', protection: 'WPA3', year: 2024 },
    complete: { ...OWNER, wifi_name: 'W2', protection: 'WPA2', year: '2025', january: true, december: true },
    change: { february: true },
  },
  {
    path: '/api/antivirus/',
    minimal: { ...DEVICE, year: 2024 },
    complete: { ...DEVICE, year: 2025, january_updated: true, december_check: true },
    change: { february_check: true },
  },
  {
    path: '/api/servers/',
    minimal: { ...DEVICE },
    complete: { machine: 2, have_backup: true, backup_date: INSTANT },
    change: { backup_date: null },
  },
  { path: '/api/server-access/', minimal: { ...OWNER }, complete: { collaborator: 3, level01: true, level06: true }, change: { level02: true } },
  { path: '/api/erp-access/', minimal: { ...OWNER }, complete: { collaborator: 3, purchase: true, service: true }, change: { sale: true } },
  {
    path: '/api/data-destroyed/',
    minimal: { ...DEVICE, when_data_is_destroyed: INSTANT },
    complete: { machine: 2, when_data_is_destroyed: '2023-01-01T00:00:00Z', i_can_destroy_data: true },
    change: { i_can_destroy_data: true },
  },
  {
    path: '/api/pen-drives/',
    minimal: { ...OWNER, checked_date: INSTANT },
    complete: { collaborator: 3, checked_date: '2023-01-01T00:00:00Z', have_virus: true },
    change: { have_virus: true },
  },
];

/**
 * Cobre o ciclo de vida de um cadastro: criar, ler, alterar e remover.
 *
 * @param resource - Cadastro e corpos de exemplo.
 * @returns Cenários na ordem de execução.
 */
function describeLifecycle({ path, minimal, complete, change }: ResourceCase): Scenario[] {
  const item = `${path}{created}/`;
  const steps: Omit<Scenario, 'identity'>[] = [
    { name: 'criar vazio', method: 'POST', path, body: {} },
    { name: 'criar mínimo', method: 'POST', path, body: minimal },
    { name: 'criar completo', method: 'POST', path, body: { ...complete, id: 999, deleted_at: INSTANT, extra: 1 } },
    { name: 'lista', method: 'GET', path },
    { name: 'detalhe', method: 'GET', path: item },
    { name: 'PATCH', method: 'PATCH', path: item, body: change },
    { name: 'PATCH vazio', method: 'PATCH', path: item, body: {} },
    { name: 'PUT parcial', method: 'PUT', path: item, body: change },
    { name: 'PUT mínimo', method: 'PUT', path: item, body: minimal },
    { name: 'remover', method: 'DELETE', path: item },
    { name: 'detalhe removido', method: 'GET', path: item },
    { name: 'remover de novo', method: 'DELETE', path: item },
    { name: 'lista após remoção', method: 'GET', path },
  ];
  return steps.map((step) => ({ ...step, identity: 'admin', name: `${path} ${step.name}` }));
}

/** Valores testados em um campo por PATCH, para não criar registros. */
const FIELD_VALUES: ReadonlyArray<readonly [string, string, readonly unknown[]]> = [
  ['/api/emails/1/', 'email_creation', [
    null, '', 5, true, [], 'ontem', '2024-03-10', '2024-03-10T12', '2024-03-10 12:30', '2024-03-10x12:30', '2024-3-1 1:2',
    '20240310T123000Z', '2024-03-10T12:30:15,5Z', '2024-03-10T12:30:15.1234567Z', '2024-03-10T12:30:15.123+05:30',
    '2024-03-10T12:30-0300', '2024-03-10T12:30 +03', '2024-03-10T12:30z', '2024-02-30T00:00:00Z', '2024-03-10T24:00:00Z',
    '2024-03-10T12:60:00Z', '2018-12-01T00:00:00', '2018-02-17T23:30:00', '0001-01-01T00:00:00Z', '9999-12-31T23:59:59Z',
    '2024-03-10T12:30:15.123456-00:00', ' 2024-03-10T12:30:00Z', '2024-03-10T12:30:00Z ', '2024-03-10T12:30:00+25:00',
    '2024-W10-7', '2024-03-10T12:30:00.Z', '10/03/2024',
  ]],
  ['/api/emails/1/', 'until', [null, '', '2024-03-10T12:00:00Z']],
  ['/api/emails/1/', 'email', [null, '', '  ', 5, 1.5, true, [], {}, 'x'.repeat(256), 'a\0b', '\ud83d', 'não é e-mail']],
  ['/api/emails/1/', 'remark', [null, '', '  ', 'x'.repeat(256)]],
  ['/api/emails/1/', 'collaborator', [
    null, '', '2', ' 2 ', '+2', '0', -1, 9999, 'abc', true, [], {}, 1.9, '1.0', 9223372036854775807n.toString(), '9223372036854775808',
  ]],
  ['/api/wifi/1/', 'year', [
    null, '', '2025', ' 2025 ', '2025.0', '2025.', '2025.5', 2025.5, 2025.0, '+2025', '-5', '2_025', 'abc', true, [], {},
    2147483647, 2147483648, -2147483649, '1e3', 1e21, '9'.repeat(1001),
  ]],
  ['/api/wifi/1/', 'january', [
    null, '', 0, 1, 2, 1.0, 0.5, '0', '1', 't', 'T', 'tRue', 'yes', 'YES', 'on', 'off', 'n', 'F', 'null', 'sim', [], {}, false,
  ]],
];

/** Consultas de filtro, busca e ordenação, com o recurso de cada uma. */
const QUERIES: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['/api/emails/', [
    'collaborator=1', 'collaborator=', 'collaborator=%201%20', 'collaborator=1.0', 'collaborator=9223372036854775808',
    'collaborator=1&collaborator=2', 'collaborator=abc&page=99', 'search=TANAKA', 'search=carlos%20jrc', 'search=carlos,ninguem',
    'search=%25', 'search=_', 'search=%5C', 'search=%00carlos', 'search=%20', 'search=%C3%87', 'ordering=-email',
    'ordering=collaborator,email', 'ordering=-collaborator,email', 'ordering=remark,-id', 'ordering=until,id', 'ordering=pk',
    'ordering=collaborator_id', 'ordering=created_at,id', 'collaborator=1&search=carlos&ordering=-id', 'email=x',
  ]],
  ['/api/cellphones/', [
    'status=true', 'status=True', 'status=TRUE', 'status=2', 'status=3', 'status=false', 'status=', 'status=0',
    'search=55-11', 'collaborator=1&status=true', 'collaborator=x&status=true', 'ordering=-model,id',
  ]],
  ['/api/wifi/', [
    'year=2024', 'year=2024.0', 'year=2024.5', 'year=%202024%20', 'year=2.024e3', 'year=', 'year=NaN', 'year=Infinity',
    'year=1e51', 'year=99999999999', 'year=-1', 'year=2_024', 'collaborator=x&year=x', 'search=w', 'ordering=-year,id',
  ]],
  ['/api/antivirus/', ['machine=1', 'machine=999', 'year=2024', 'search=x', 'ordering=machine,-year', 'ordering=-machine,id']],
  ['/api/servers/', ['have_backup=true', 'have_backup=false', 'machine=5', 'ordering=-backup_date,id', 'ordering=backup_date,-id']],
  ['/api/server-access/', ['collaborator=1', 'ordering=-id', 'ordering=level01,id']],
  ['/api/erp-access/', ['collaborator=1', 'ordering=-id']],
  ['/api/data-destroyed/', ['machine=1', 'ordering=-when_data_is_destroyed']],
  ['/api/pen-drives/', ['have_virus=true', 'have_virus=false', 'collaborator=1', 'ordering=-checked_date']],
];

/** Acesso ao detalhe com ids e consultas incomuns. */
const DETAIL_SCENARIOS: readonly Scenario[] = [
  ...['abc', '0', '-1', '+1', '%201', '1_0', '01', '9223372036854775808', '%00', '1.5', '%C2%B2'].map((id): Scenario => (
    { name: `detalhe com id ${id}`, method: 'GET', path: `/api/emails/${id}/`, identity: 'admin' }
  )),
  { name: 'detalhe fora do filtro', method: 'GET', path: '/api/emails/1/?collaborator=2', identity: 'admin' },
  { name: 'detalhe com filtro inválido', method: 'GET', path: '/api/emails/1/?collaborator=abc', identity: 'admin' },
  { name: 'detalhe fora da busca', method: 'GET', path: '/api/emails/1/?search=ninguem', identity: 'admin' },
  { name: 'PATCH fora do filtro', method: 'PATCH', path: '/api/emails/1/?collaborator=2', identity: 'admin', body: {} },
  { name: 'DELETE fora do filtro', method: 'DELETE', path: '/api/emails/1/?collaborator=2', identity: 'admin' },
  { name: 'detalhe sem token', method: 'GET', path: '/api/emails/1/' },
  { name: 'detalhe sem barra final', method: 'GET', path: '/api/emails/1', identity: 'admin' },
  { name: 'detalhe por HEAD', method: 'HEAD', path: '/api/emails/1/', identity: 'admin' },
  { name: 'detalhe com usuário comum', method: 'GET', path: '/api/emails/1/', identity: 'common' },
  { name: 'PUT na coleção', method: 'PUT', path: '/api/emails/', identity: 'admin', body: {} },
  { name: 'PATCH inexistente com JSON inválido', method: 'PATCH', path: '/api/emails/9999/', identity: 'admin', rawBody: '{' },
  { name: 'PATCH com JSON inválido', method: 'PATCH', path: '/api/emails/1/', identity: 'admin', rawBody: '{' },
  { name: 'PATCH com lista', method: 'PATCH', path: '/api/emails/1/', identity: 'admin', body: [] },
  { name: 'PUT em registro inexistente', method: 'PUT', path: '/api/emails/9999/', identity: 'admin', body: {} },
  { name: 'POST com filtro inválido', method: 'POST', path: '/api/emails/?collaborator=abc', identity: 'admin', body: {} },
];

/** Cenários dos nove cadastros dependentes. */
export const RESOURCE_SCENARIOS: readonly Scenario[] = [
  ...RESOURCES.flatMap(describeLifecycle),
  ...QUERIES.flatMap(([path, queries]) => queries.map((query): Scenario => (
    { name: `${path}?${query}`, method: 'GET', path: `${path}?${query}`, identity: 'admin' }
  ))),
  ...DETAIL_SCENARIOS,
  ...FIELD_VALUES.flatMap(([path, field, values]) => values.map((value): Scenario => (
    { name: `${path} ${field} = ${JSON.stringify(value).slice(0, 60)}`, method: 'PATCH', path, identity: 'admin', body: { [field]: value } }
  ))),
];
