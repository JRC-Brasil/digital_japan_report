import type { Scenario } from './scenarios.js';

const LOGIN = '/api/auth/login/';
const REFRESH = '/api/auth/refresh/';
const LOGOUT = '/api/auth/logout/';
const ME = '/api/auth/me/';
const REGISTER = '/api/auth/register/';
const PASSWORD = 'senha-longa-1';

/** Corpos que não são JSON válido, com o trecho que provoca cada erro. */
const INVALID_JSON = [
  '{', '{"a"}', '{"a":1,}', '[1,', '[1,]', 'nada', '   ', '{"a" 1}', '{"a":NaN}', '{"a":-Infinity}', '{"a":"x', '{} x',
  '{"a":"\u0001"}', '{"a":"\\q"}', '{"a":"\\u12"}', '"\\', '{a:1}', '\n {"a":\n x}', '[1 2]', '{"a":1 "b"}', '{"é😀":x}',
  '{"a":-}', '{"a":01}', '\uFEFF{}',
];

/** Corpos JSON que não são um objeto. */
const NON_OBJECTS = ['"txt"', '5', '1.5', 'true', 'null', ''];

/** Corpos de registro que exercitam cada validação. */
const REGISTRATIONS: ReadonlyArray<readonly [string, Record<string, unknown>]> = [
  ['nome com 151 caracteres', { username: 'x'.repeat(151), email: 'a@b', password: PASSWORD }],
  ['nome longo e inválido', { username: 'x y'.repeat(60), password: PASSWORD }],
  ['campos vazios e nulos', { username: '', email: null, password: '' }],
  ['tipos errados', { username: true, email: [], password: {} }],
  ['e-mail longo e inválido', { username: 'r1', email: 'a b'.repeat(100), password: '\0' }],
  ['e-mail longo', { username: 'r1', email: `${'a'.repeat(250)}@b.com`, password: PASSWORD }],
  ['duplicado com senha curta', { username: 'admin', password: '\u00001' }],
  ['nome com caractere nulo', { username: 'x\0y', password: PASSWORD }],
  ['nome com surrogate', { username: '\ud83d', password: PASSWORD }],
  ['nome com espaço interno', { username: ' tr im', password: PASSWORD }],
  ['senha curta após remover espaços', { username: 'r1', password: '   1234567   ' }],
  ['e-mail numérico', { username: 'r1', email: 5, password: PASSWORD }],
  ['e-mail vazio', { username: 'r1', email: '', password: PASSWORD }],
  ['e-mail normalizado', { username: 'r2', email: ' A@B.COM ', password: PASSWORD }],
  ['e-mail localhost', { username: 'r3', email: 'a@localhost', password: PASSWORD }],
  ['e-mail com IP', { username: 'r4', email: 'a@[127.0.0.1]', password: PASSWORD }],
  ['e-mail com domínio acentuado', { username: 'r5', email: 'a@ção.com', password: PASSWORD }],
  ['nome acentuado', { username: 'çé.ok@+-_', password: PASSWORD }],
  ['nome normalizado', { username: '①ab', password: PASSWORD }],
  ['nome só muda a caixa', { username: 'ADMIN', password: PASSWORD }],
  ['senha numérica', { username: 'r6', password: 12345678 }],
];

/** Protocolo HTTP observado pelas rotas de autenticação. */
const PROTOCOL_SCENARIOS: readonly Scenario[] = [
  { name: 'me sem token', method: 'GET', path: ME },
  { name: 'me com token inválido', method: 'GET', path: ME, identity: 'invalid' },
  { name: 'me com esquema em minúsculas', method: 'GET', path: ME, headers: { Authorization: 'bearer x' } },
  { name: 'me com Authorization vazio', method: 'GET', path: ME, headers: { Authorization: '' } },
  { name: 'me com Bearer sem token', method: 'GET', path: ME, headers: { Authorization: 'Bearer' } },
  { name: 'me com três partes', method: 'GET', path: ME, headers: { Authorization: 'Bearer a b' } },
  { name: 'me por HEAD', method: 'HEAD', path: ME, identity: 'admin' },
  { name: 'me por POST', method: 'POST', path: ME, identity: 'admin', body: {} },
  { name: 'me por POST sem token', method: 'POST', path: ME, body: {} },
  { name: 'me sem barra final', method: 'GET', path: '/api/auth/me?a=1', identity: 'admin' },
  { name: 'me com format=json', method: 'GET', path: `${ME}?format=json`, identity: 'admin' },
  { name: 'me com format=api', method: 'GET', path: `${ME}?format=api`, identity: 'admin' },
  { name: 'me com format inválido sem token', method: 'GET', path: `${ME}?format=pdf` },
  { name: 'me com Accept não suportado', method: 'GET', path: ME, identity: 'admin', headers: { Accept: 'application/pdf' } },
  { name: 'me com Accept genérico', method: 'GET', path: ME, identity: 'admin', headers: { Accept: 'text/csv, */*;q=0.1' } },
  { name: 'me com Origin permitida', method: 'GET', path: ME, identity: 'admin', headers: { Origin: 'http://localhost:8080' } },
  { name: 'me com Origin recusada', method: 'GET', path: ME, identity: 'admin', headers: { Origin: 'http://invasor.test' } },
  { name: 'login sem barra final', method: 'POST', path: '/api/auth/login', body: {} },
  { name: 'login ignora token inválido', method: 'POST', path: LOGIN, identity: 'invalid', body: {} },
  { name: 'login com format inválido', method: 'POST', path: `${LOGIN}?format=pdf`, body: {} },
  { name: 'logout por PUT', method: 'PUT', path: LOGOUT, body: {} },
  { name: 'registro por GET', method: 'GET', path: REGISTER, identity: 'admin' },
  { name: 'registro por GET sem token', method: 'GET', path: REGISTER },
  { name: 'registro por GET de usuário comum', method: 'GET', path: REGISTER, identity: 'common' },
  { name: 'raiz de auth', method: 'GET', path: '/api/auth/' },
  { name: 'rota fora da API', method: 'GET', path: '/rota-inexistente/' },
  { name: 'healthz por HEAD', method: 'HEAD', path: '/healthz/' },
  { name: 'healthz por OPTIONS', method: 'OPTIONS', path: '/healthz/' },
  { name: 'healthz com Host em maiúsculas e ponto', method: 'GET', path: '/healthz/', headers: { Host: 'LOCALHOST.:99' } },
];

/** Tipos de conteúdo e coerção de valores nos corpos de login. */
const LOGIN_BODY_SCENARIOS: readonly Scenario[] = [
  { name: 'login com tipos errados', method: 'POST', path: LOGIN, body: { username: true, password: [] } },
  { name: 'login com números', method: 'POST', path: LOGIN, body: { username: 5, password: 1.5 } },
  { name: 'login com caractere nulo', method: 'POST', path: LOGIN, body: { username: 'a\0', password: 'x' } },
  { name: 'login com surrogate', method: 'POST', path: LOGIN, rawBody: '{"username":"\\ud83d","password":"x"}' },
  { name: 'login com espaços nas pontas', method: 'POST', path: LOGIN, body: { username: '  admin ', password: 'admin123' } },
  { name: 'login por multipart', method: 'POST', path: LOGIN, rawBody: '--b\r\nContent-Disposition: form-data; name="username"\r\n\r\nzz\r\n--b--\r\n', headers: { 'Content-Type': 'multipart/form-data; boundary=b' } },
  { name: 'login por formulário com campo repetido', method: 'POST', path: LOGIN, rawBody: 'username=admin&username=', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
  { name: 'refresh com access token', method: 'POST', path: REFRESH, body: { refresh: '{access}' } },
  { name: 'logout com token inválido', method: 'POST', path: LOGOUT, body: { refresh: 'invalido' } },
];

/** Cenários detalhados de autenticação, que não dependem das outras rotas. */
export const AUTH_DETAIL_SCENARIOS: readonly Scenario[] = [
  ...PROTOCOL_SCENARIOS,
  ...LOGIN_BODY_SCENARIOS,
  ...[...INVALID_JSON, ...NON_OBJECTS].map((rawBody) => (
    { name: `login com corpo ${JSON.stringify(rawBody)}`, method: 'POST', path: LOGIN, rawBody }
  )),
  ...REGISTRATIONS.map(([name, body]): Scenario => (
    { name: `registro: ${name}`, method: 'POST', path: REGISTER, identity: 'admin', body }
  )),
];
