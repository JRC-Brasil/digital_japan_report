import { describe, expect, it } from 'vitest';
import { buildDatabaseUrl, loadConfig } from '../../src/config.js';

const PRODUCTION = { DEBUG: 'False', SECRET_KEY: 'chave', DB_USER: 'app', DB_PASSWORD: 'segredo' };

/** Garante que o Node lê o mesmo ambiente do Django, com os mesmos padrões. */
describe('loadConfig', () => {
  /** Sem variáveis, valem os padrões de desenvolvimento do settings.py. */
  it('usa os padrões do Django quando o ambiente está vazio', () => {
    expect(loadConfig({})).toEqual({
      debug: true,
      secretKey: 'django-insecure-dev-only-key',
      allowedHosts: ['localhost', '127.0.0.1', 'backend'],
      corsAllowedOrigins: ['http://localhost:8080'],
      accessTokenLifetimeMinutes: 30,
      refreshTokenLifetimeDays: 1,
      database: { name: 'relatoriojapao', user: 'admin', password: 'admin', host: 'localhost', port: 5432 },
      port: 8000,
      logLevel: 'info',
    });
  });

  /** Fora de desenvolvimento, credencial ausente derruba o processo. */
  it.each(['SECRET_KEY', 'DB_USER', 'DB_PASSWORD'])('exige %s quando DEBUG=False', (name) => {
    expect(() => loadConfig({ ...PRODUCTION, [name]: undefined })).toThrow(`${name} ausente`);
  });

  /** As grafias aceitas são as do python-decouple. */
  it.each([['True', true], ['1', true], ['on', true], ['False', false], ['0', false], ['', false]])(
    'interpreta DEBUG="%s" como %s',
    (raw, expected) => {
      expect(loadConfig({ ...PRODUCTION, DEBUG: raw }).debug).toBe(expected);
    },
  );

  /** O erro mostra o valor recebido e o formato esperado. */
  it.each([
    [{ DEBUG: 'talvez' }, 'DEBUG inválida: "talvez"'],
    [{ DB_PORT: 'abc' }, 'DB_PORT inválida: "abc"'],
    [{ PORT: '0' }, 'PORT inválida: "0"'],
    [{ LOG_LEVEL: 'alto' }, 'LOG_LEVEL inválida: "alto"'],
  ])('rejeita %o', (env, message) => {
    expect(() => loadConfig(env)).toThrow(message);
  });

  /** Listas ignoram espaços e itens vazios. */
  it('separa ALLOWED_HOSTS por vírgula', () => {
    expect(loadConfig({ ALLOWED_HOSTS: ' a.test , ,b.test' }).allowedHosts).toEqual(['a.test', 'b.test']);
  });
});

/** Garante que o Prisma recebe uma URL válida a partir de `DB_*`. */
describe('buildDatabaseUrl', () => {
  /** Caracteres reservados não podem quebrar a URL. */
  it('codifica usuário, senha e nome do banco', () => {
    const url = buildDatabaseUrl({ name: 'a/b', user: 'u@x', password: 'p:/?#', host: 'db', port: 5433 });
    expect(url).toBe('postgresql://u%40x:p%3A%2F%3F%23@db:5433/a%2Fb');
  });
});
