import { decodeJwt } from 'jose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import catalog from '../../fixtures/oracle-catalog.json' with { type: 'json' };
import { resetDatabase } from '../../helpers/test-database.js';
import { TestServer } from '../../helpers/test-server.js';

/** Efeitos da autenticação no banco, que o catálogo HTTP não mostra. */
describe('persistência da autenticação', () => {
  let server: TestServer;

  /** Sobe o backend uma vez. */
  beforeAll(async () => { server = await TestServer.start(); });
  /** Libera porta e conexão. */
  afterAll(() => server.stop());
  /** Começa cada teste com um usuário comum. */
  beforeEach(async () => {
    await resetDatabase(server.prisma);
    await server.createUser('ana', 'segredo1');
  });

  /** Claims e duração são os do simplejwt. */
  it('emite tokens com os claims do Django', async () => {
    const { access, refresh } = await server.login('ana', 'segredo1');
    const [accessClaims, refreshClaims] = [decodeJwt(access), decodeJwt(refresh)];
    expect(accessClaims).toMatchObject({ token_type: 'access', user_id: 1, jti: expect.stringMatching(/^[0-9a-f]{32}$/) });
    expect(refreshClaims).toMatchObject({ token_type: 'refresh', user_id: 1 });
    expect(accessClaims.exp! - accessClaims.iat!).toBe(30 * 60);
    expect(refreshClaims.exp! - refreshClaims.iat!).toBe(24 * 60 * 60);
  });

  /** A linha do login tem o mesmo formato da gravada pelo Django. */
  it('registra o refresh do login como o simplejwt', async () => {
    const { refresh } = await server.login('ana', 'segredo1');
    const claims = decodeJwt(refresh);
    const rows = await server.prisma.outstandingToken.findMany({ include: { blacklistedToken: true } });
    expect(rows).toEqual([expect.objectContaining({
      token: refresh, jti: claims.jti, userId: 1, createdAt: expect.any(Date),
      expiresAt: new Date(claims.exp! * 1000), blacklistedToken: null,
    })]);
  });

  /** Só o token antigo entra na blacklist; o novo não ganha linha até ser invalidado. */
  it('grava a rotação e o logout nas tabelas do simplejwt', async () => {
    const { refresh } = await server.login('ana', 'segredo1');
    const rotated = await server.call('POST', '/api/auth/refresh/', { body: { refresh } });
    expect(await server.prisma.outstandingToken.count()).toBe(1);
    expect(await server.prisma.blacklistedToken.count()).toBe(1);
    const logout = await server.call('POST', '/api/auth/logout/', { body: { refresh: rotated.body.refresh } });
    expect(logout.status).toBe(200);
    const last = await server.prisma.outstandingToken.findFirst({ orderBy: { id: 'desc' }, include: { blacklistedToken: true } });
    expect(last).toMatchObject({ userId: null, createdAt: null, blacklistedToken: { blacklistedAt: expect.any(Date) } });
  });

  /** O usuário registrado tem os mesmos padrões de `create_user`. */
  it('registra usuário com os padrões do Django', async () => {
    await server.createUser('chefe', 'segredo1', { isStaff: true });
    const { access: token } = await server.login('chefe', 'segredo1');
    const body = { username: 'registrado', password: 'senha-longa-1', is_staff: true };
    expect((await server.call('POST', '/api/auth/register/', { token, body })).status).toBe(201);
    const { isActive, isStaff, isSuperuser, email, firstName, lastName, lastLogin, password } =
      await server.prisma.user.findUniqueOrThrow({ where: { username: 'registrado' } });
    expect({ isActive, isStaff, isSuperuser, email, firstName, lastName, hasLastLogin: lastLogin !== null })
      .toEqual(catalog.persistence.registeredUser);
    expect(password).toMatch(new RegExp(`^${catalog.persistence.passwordHash.algorithm}\\$${catalog.persistence.passwordHash.iterations}\\$`));
    await expect(server.login('registrado', 'senha-longa-1')).resolves.toHaveProperty('access');
  });

  /** Falha do banco vira 500 genérico, sem detalhes internos. */
  it('não expõe erro interno', async () => {
    const broken = await TestServer.start({ database: { ...server.config.database, name: 'banco_que_nao_existe' } });
    const { status, body } = await broken.call('POST', '/api/auth/login/', { body: { username: 'ana', password: 'x' } });
    await broken.stop();
    expect({ status, body }).toEqual({ status: 500, body: { detail: 'Erro interno do servidor.' } });
  });

  /** Sem DEBUG, POST sem barra final redireciona em vez de falhar. */
  it('redireciona POST sem barra em produção', async () => {
    const production = await TestServer.start({ debug: false });
    const redirect = await fetch(`${production.baseUrl}/api/auth/login`, { method: 'POST', redirect: 'manual' });
    await production.stop();
    expect([redirect.status, redirect.headers.get('location')]).toEqual([301, '/api/auth/login/']);
  });
});
