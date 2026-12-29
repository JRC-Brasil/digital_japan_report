/** Variáveis de ambiente cruas, no formato de `process.env`. */
export type Environment = Readonly<Record<string, string | undefined>>;

/** Credenciais e endereço do PostgreSQL existente (tabelas criadas pelo Django). */
export interface DatabaseConfig {
  readonly name: string;
  readonly user: string;
  readonly password: string;
  readonly host: string;
  readonly port: number;
}

/** Configuração validada do backend, com os mesmos nomes e padrões do Django. */
export interface AppConfig {
  readonly debug: boolean;
  readonly secretKey: string;
  readonly allowedHosts: readonly string[];
  readonly corsAllowedOrigins: readonly string[];
  readonly accessTokenLifetimeMinutes: number;
  readonly refreshTokenLifetimeDays: number;
  readonly database: DatabaseConfig;
  readonly port: number;
  readonly logLevel: string;
}

const TRUE_VALUES = new Set(['y', 'yes', 't', 'true', 'on', '1']);
const FALSE_VALUES = new Set(['n', 'no', 'f', 'false', 'off', '0']);
const LOG_LEVELS = new Set(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']);

/**
 * Lê um booleano aceitando as mesmas grafias do python-decouple.
 *
 * @param env - Variáveis de ambiente.
 * @param name - Nome da variável.
 * @param fallback - Valor usado quando a variável não existe.
 * @returns Valor booleano.
 * @throws Error quando a grafia não é reconhecida.
 */
function readBoolean(env: Environment, name: string, fallback: boolean): boolean {
  const raw = env[name];
  if (raw === undefined) return fallback;
  const value = raw.toLowerCase();
  if (TRUE_VALUES.has(value)) return true;
  if (value === '' || FALSE_VALUES.has(value)) return false;
  throw new Error(`${name} inválida: "${raw}". Formato esperado: True ou False.`);
}

/**
 * Lê um inteiro positivo.
 *
 * @param env - Variáveis de ambiente.
 * @param name - Nome da variável.
 * @param fallback - Valor usado quando a variável não existe.
 * @returns Inteiro maior que zero.
 * @throws Error quando o valor não é um inteiro positivo.
 */
function readPositiveInteger(env: Environment, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (/^\d+$/.test(raw.trim()) && Number.isSafeInteger(value) && value > 0) return value;
  throw new Error(`${name} inválida: "${raw}". Formato esperado: inteiro maior que zero.`);
}

/**
 * Lê uma lista separada por vírgulas, sem espaços nem itens vazios.
 *
 * @param env - Variáveis de ambiente.
 * @param name - Nome da variável.
 * @param fallback - Texto usado quando a variável não existe.
 * @returns Itens da lista.
 */
function readList(env: Environment, name: string, fallback: string): string[] {
  const items = (env[name] ?? fallback).split(',').map((item) => item.trim());
  return items.filter((item) => item !== '');
}

/**
 * Lê uma credencial, que só tem valor padrão em desenvolvimento.
 *
 * A mensagem de erro cita apenas o nome da variável, nunca o valor.
 *
 * @param env - Variáveis de ambiente.
 * @param name - Nome da variável.
 * @param debug - Se o backend está em modo de desenvolvimento.
 * @param developmentDefault - Valor usado somente com DEBUG ligado.
 * @returns Valor da credencial.
 * @throws Error quando a credencial falta ou está vazia.
 */
function readCredential(
  env: Environment,
  name: string,
  debug: boolean,
  developmentDefault: string,
): string {
  const value = env[name] ?? (debug ? developmentDefault : undefined);
  if (value) return value;
  throw new Error(`${name} ausente ou vazia: valor obrigatório.`);
}

/**
 * Lê o nível de log do Pino.
 *
 * @param env - Variáveis de ambiente.
 * @returns Nível de log válido.
 * @throws Error quando o nível não existe no Pino.
 */
function readLogLevel(env: Environment): string {
  const level = env.LOG_LEVEL ?? 'info';
  if (LOG_LEVELS.has(level)) return level;
  throw new Error(`LOG_LEVEL inválida: "${level}". Use um destes: ${[...LOG_LEVELS].join(', ')}.`);
}

/**
 * Lê os dados de conexão do PostgreSQL.
 *
 * @param env - Variáveis de ambiente.
 * @param debug - Se o backend está em modo de desenvolvimento.
 * @returns Configuração do banco.
 */
function loadDatabaseConfig(env: Environment, debug: boolean): DatabaseConfig {
  return {
    name: env.DB_NAME ?? 'relatoriojapao',
    user: readCredential(env, 'DB_USER', debug, 'admin'),
    password: readCredential(env, 'DB_PASSWORD', debug, 'admin'),
    host: env.DB_HOST ?? 'localhost',
    port: readPositiveInteger(env, 'DB_PORT', 5432),
  };
}

/**
 * Valida o ambiente e monta a configuração do backend.
 *
 * @param env - Variáveis de ambiente.
 * @returns Configuração imutável da aplicação.
 * @throws Error quando uma variável obrigatória falta ou é inválida.
 */
export function loadConfig(env: Environment): AppConfig {
  const debug = readBoolean(env, 'DEBUG', true);
  return {
    debug,
    secretKey: readCredential(env, 'SECRET_KEY', debug, 'django-insecure-dev-only-key'),
    allowedHosts: readList(env, 'ALLOWED_HOSTS', 'localhost,127.0.0.1,backend'),
    corsAllowedOrigins: readList(env, 'CORS_ALLOWED_ORIGINS', 'http://localhost:8080'),
    accessTokenLifetimeMinutes: readPositiveInteger(env, 'ACCESS_TOKEN_LIFETIME_MINUTES', 30),
    refreshTokenLifetimeDays: readPositiveInteger(env, 'REFRESH_TOKEN_LIFETIME_DAYS', 1),
    database: loadDatabaseConfig(env, debug),
    port: readPositiveInteger(env, 'PORT', 8000),
    logLevel: readLogLevel(env),
  };
}

/**
 * Monta a URL de conexão do Prisma a partir das variáveis `DB_*`.
 *
 * @param database - Dados de conexão do PostgreSQL.
 * @returns URL com credenciais codificadas.
 */
export function buildDatabaseUrl(database: DatabaseConfig): string {
  const user = encodeURIComponent(database.user);
  const password = encodeURIComponent(database.password);
  const name = encodeURIComponent(database.name);
  return `postgresql://${user}:${password}@${database.host}:${database.port}/${name}`;
}
