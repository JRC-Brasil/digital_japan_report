import type { Scenario } from './scenarios.js';

const INSTANT = '2024-03-10T12:00:00Z';
const COLLABORATORS = '/api/collaborators/';
const MACHINES = '/api/machines/';
const SOFTWARE = '/api/software/';

const COLLABORATOR = { full_name: 'Principal Um', domain_user: 'principal.um', date_hired: '2024-03-10', office: 'TI' };
const MACHINE = {
  model: 'Principal M1', type: 'notebook', service_tag: 'PRINCIPAL1', operacional_system: 'Windows 11', ram_memory: '16GB',
  disk_memory: '512GB', ip: '10.98.0.1', mac_address: '0A:98:00:00:00:01', administrator: 'TI', cod_jdb: 'JDB2',
  date_purchase: '2024-01-15',
};
const LICENCE = { key: 'PRINCIPAL-KEY', type_licence: 'oem', last_purchase_date: '2024-02-01', departament: 'TI' };

/** Método, caminho e corpo de uma requisição autenticada. */
type Step = readonly [method: string, path: string, body?: unknown];

/** Consultas de filtro, busca e ordenação por cadastro. */
const QUERIES: ReadonlyArray<readonly [string, readonly string[]]> = [
  [COLLABORATORS, [
    'office=TI', 'office=%20TI%20', 'office=ti', 'office=%00', 'office=', 'office=TI&office=Vendas', 'admin_privilege=true',
    'status=false', 'ordering=date_hired', 'ordering=-date_hired,full_name', 'ordering=id', 'search=TANAKA&fired=false',
    'search=maria.silva', 'search=Vendas', 'page=2',
  ]],
  [MACHINES, [
    'type=notebook', 'type=%00&sold_out=x', 'type=desktop&crypto_disk=true', 'sold_out=false', 'quantity=1',
    'ordering=-date_purchase', 'ordering=type', 'ordering=-model', 'search=192.168.1.101', 'search=pc-ti', 'search=GHI9012',
  ]],
  [SOFTWARE, [
    'type_licence=oem', 'type_licence=oem%09', 'departament=TI', 'search=office%20365', 'search=XXXXX-SAP',
    'ordering=-software_name', 'ordering=key',
  ]],
];

/** Valores testados em um campo por PATCH, para não criar registros. */
const FIELD_VALUES: ReadonlyArray<readonly [string, string, readonly unknown[]]> = [
  [`${COLLABORATORS}3/`, 'date_hired', [
    null, '', true, 20240310, '20240310', '2024-W10', '2024-W10-7', '2024W107', '2024-3-1', '2024-3-1\n', ' 2024-03-10',
    '2024-03-10 ', '2024-02-30', '2024-02-29T', '2024-03-10T00:00:00Z', '0001-01-01', '9999-12-31', '0000-01-01', '1582-10-10',
    '2020-W53', '2021-W53', '10/03/2024',
  ]],
  [`${COLLABORATORS}3/`, 'date_fired', [null, '', '2024-03-10']],
  [`${COLLABORATORS}3/`, 'full_name', [' João Yamamoto ', 'Maria Silva', 'maria silva', null, '', 'x'.repeat(256), 'a\0', '\ud800']],
  [`${COLLABORATORS}3/`, 'emails', [
    null, 'x', {}, [], [{}], [{ email: '' }], [null, 1, { email: 'a' }, { email: 'a', email_creation: INSTANT }, []],
  ]],
  [`${COLLABORATORS}3/`, 'software_ids', [
    null, {}, 5, [null, '1', 1.5, true, 'x', {}], ['9'.repeat(1001)], [9999], [2, 2], [1, 2], [2], [1, 3], [],
  ]],
  [`${COLLABORATORS}3/`, 'machine_ids', ['x', [9999], [1, 2], [2, 1], []]],
  [`${MACHINES}3/`, 'collaborator_id', ['', true, 1.5, [], 9999, '1', 2, null, 3]],
  [`${MACHINES}3/`, 'hostname', [null, '', '  novo  ']],
  [`${MACHINES}3/`, 'mac_address', ['AA:BB:CC:DD:EE:01', 'x'.repeat(18)]],
  [`${MACHINES}3/`, 'date_sold_out', ['2024-01-01T10:00', '2024-01-01', null]],
  [`${SOFTWARE}3/`, 'software_name', ['', null, '  ', 'x'.repeat(256), 'Windows 11 Pro']],
  [`${SOFTWARE}3/`, 'observation', [null, '', '  a\n', 'x'.repeat(300)]],
  [`${SOFTWARE}3/`, 'on_use', [null, -1, '28', 2147483648]],
  [`${SOFTWARE}3/`, 'expires_at', ['', '2027-01-01', null]],
];

/** Regras que dependem de mais de um cadastro, na ordem de execução. */
const RULES: Readonly<Record<string, Step>> = {
  'criação com todos os vínculos': ['POST', COLLABORATORS, {
    ...COLLABORATOR, fired: true, status: true,
    emails: [{ email: 'b@x', email_creation: INSTANT }, { email: 'a@x', email_creation: INSTANT, collaborator: 1, id: 1 }],
    software_ids: [1, '2'], machine_ids: [3],
  }],
  'e-mails criados': ['GET', `${COLLABORATORS}{collaborator}/`],
  'criação com vínculo repetido': ['POST', COLLABORATORS, { ...COLLABORATOR, full_name: 'P2', domain_user: 'p2', machine_ids: [1, 1] }],
  'criação desfeita não aparece': ['GET', `${COLLABORATORS}?search=p2`],
  'criação com e-mail inválido': ['POST', COLLABORATORS, { ...COLLABORATOR, emails: [{}] }],
  'PATCH desfaz desligamento': ['PATCH', `${COLLABORATORS}{collaborator}/`, { fired: false }],
  'PATCH reativa após desfazer': ['PATCH', `${COLLABORATORS}{collaborator}/`, { status: true }],
  'máquina do colaborador': ['POST', MACHINES, { ...MACHINE, collaborator_id: '{collaborator}' }],
  'PATCH vazio mantém vínculo': ['PATCH', `${MACHINES}{machine}/`, {}],
  'máquina por PUT sem vínculo no corpo': ['PUT', `${MACHINES}{machine}/`, { ...MACHINE, quantity: '3', crypto_usb: true }],
  'máquina por PUT incompleto': ['PUT', `${MACHINES}{machine}/`, { model: 'M' }],
  'remoção do colaborador': ['DELETE', `${COLLABORATORS}{collaborator}/`],
  'máquina mostra colaborador removido': ['GET', `${MACHINES}{machine}/`],
  'máquina recusa colaborador removido': ['PATCH', `${MACHINES}{machine}/`, { collaborator_id: '{collaborator}' }],
  'e-mail de colaborador removido continua': ['GET', '/api/emails/?search=b@x'],
  'remoção de máquina': ['DELETE', `${MACHINES}{machine}/`],
  'máquina recriada após remoção': ['POST', MACHINES, MACHINE],
  'licença completa': ['POST', SOFTWARE, { ...LICENCE, software_name: ' Suite ', quantity: 5, on_use: 2, observation: 'nota', expires_at: '2027-01-01' }],
  'licença por PUT mínimo': ['PUT', `${SOFTWARE}{created}/`, LICENCE],
  'licença removida': ['DELETE', `${SOFTWARE}{created}/`],
  'licença removida some': ['GET', `${SOFTWARE}{created}/`],
  'colaboradores no fim': ['GET', COLLABORATORS],
  'máquinas no fim': ['GET', MACHINES],
  'licenças no fim': ['GET', SOFTWARE],
  'raiz com format': ['GET', '/api/?format=json'],
  'raiz com format vazio': ['GET', '/api/?format='],
  'raiz com format inválido': ['GET', '/api/?format=xml'],
  'raiz sem barra final': ['GET', '/api'],
  'raiz por POST': ['POST', '/api/', {}],
  'raiz por HEAD': ['HEAD', '/api/'],
};

/** Cenários dos três cadastros principais, que rodam depois dos demais. */
export const PRINCIPAL_SCENARIOS: readonly Scenario[] = [
  ...QUERIES.flatMap(([path, queries]) => queries.map((query): Scenario => (
    { name: `${path}?${query}`, method: 'GET', path: `${path}?${query}`, identity: 'admin' }
  ))),
  ...FIELD_VALUES.flatMap(([path, field, values]) => values.map((value): Scenario => (
    { name: `${path} ${field} = ${JSON.stringify(value).slice(0, 60)}`, method: 'PATCH', path, identity: 'admin', body: { [field]: value } }
  ))),
  ...Object.entries(RULES).map(([name, [method, path, body]]): Scenario => (
    { name, method, path, identity: 'admin', ...(body === undefined ? {} : { body }) }
  )),
];
