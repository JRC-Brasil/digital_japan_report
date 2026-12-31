import { describe, expect, it } from 'vitest';
import { deriveAccess, issueRefresh, rotateRefresh } from '../../../src/domain/auth/token.js';
import { normalizeEmail, normalizeUsername } from '../../../src/domain/auth/user.js';

const LIFETIMES = { access: 1800, refresh: 86_400 };

/** Regras de claims copiadas do simplejwt. */
describe('claims dos tokens', () => {
  const refresh = issueRefresh(7, 'a', 1000, LIFETIMES);

  /** No login, o par nasce no mesmo instante. */
  it('emite refresh de 24 horas e access de 30 minutos', () => {
    expect(refresh).toEqual({ token_type: 'refresh', exp: 87_400, iat: 1000, jti: 'a', user_id: 7 });
    expect(deriveAccess(refresh, 'b', 1000, LIFETIMES))
      .toEqual({ token_type: 'access', exp: 2800, iat: 1000, jti: 'b', user_id: 7 });
  });

  /** Quirk do simplejwt: o access de uma rotação herda o `iat` do refresh recebido. */
  it('rotaciona o refresh e mantém o iat antigo no access', () => {
    expect(rotateRefresh(refresh, 'c', 5000, LIFETIMES)).toMatchObject({ exp: 91_400, iat: 5000, jti: 'c', user_id: 7 });
    expect(deriveAccess(refresh, 'd', 5000, LIFETIMES)).toMatchObject({ exp: 6800, iat: 1000 });
  });
});

/** Normalizações aplicadas pelo Django ao criar usuário. */
describe('normalização de usuário', () => {
  /** Só o domínio do e-mail muda de caixa. */
  it('normaliza e-mail e nome', () => {
    expect(normalizeEmail('Ab@EXAMPLE.Com')).toBe('Ab@example.com');
    expect(normalizeEmail('')).toBe('');
    expect(normalizeUsername('①ab')).toBe('1ab');
  });
});
