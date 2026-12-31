import { describe, expect, it } from 'vitest';
import { DjangoPasswordHasher } from '../../../src/infrastructure/auth/django-password-hasher.js';
import { JoseTokenSigner } from '../../../src/infrastructure/auth/jose-token-signer.js';

/** Gerados pelo Django 4.2.7 e pelo PyJWT com segredos criados só para este teste. */
const DJANGO_HASH = 'pbkdf2_sha256$600000$vetorDeTesteDjango0001$0OJcHY3UupWBmBWl+4Wmo0lESeygJoSpEClfMMzfOCE=';
const DJANGO_SECRET = 'vetor-de-teste-django-secret-key';
const DJANGO_CLAIMS = { token_type: 'access', exp: 4102444800, iat: 1700000000, jti: '0'.repeat(32), user_id: 1 } as const;
const DJANGO_TOKEN = [
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9',
  'eyJ0b2tlbl90eXBlIjoiYWNjZXNzIiwiZXhwIjo0MTAyNDQ0ODAwLCJpYXQiOjE3MDAwMDAwMDAsImp0aSI6IjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwIiwidXNlcl9pZCI6MX0',
  'hpTUAxFbQjR14_4egniu5zQjefi4RzmvN6cBtV1UVjs',
].join('.');

/** Trava o formato de senha dos usuários existentes. */
describe('DjangoPasswordHasher', () => {
  const hasher = new DjangoPasswordHasher();

  /** Usuário criado no Django precisa entrar pelo Node. */
  it('confere um hash gerado pelo Django', async () => {
    expect(await hasher.verify('senha-vetor-1', DJANGO_HASH)).toBe(true);
    expect(await hasher.verify('outra-senha', DJANGO_HASH)).toBe(false);
  });

  /** O hash novo usa algoritmo, iterações e tamanho de salt do Django 4.2. */
  it('gera hash no formato do Django, com salt novo a cada chamada', async () => {
    const [first, second] = await Promise.all([hasher.hash('abc'), hasher.hash('abc')]);
    expect(first).toMatch(/^pbkdf2_sha256\$600000\$[a-zA-Z0-9]{22}\$[A-Za-z0-9+/]{43}=$/);
    expect(first).not.toBe(second);
    expect(await hasher.verify('abc', first)).toBe(true);
  });

  /** Senha inutilizável (`!`) e outros algoritmos nunca conferem. */
  it.each(['!inutilizavel', '', 'md5$salt$abc'])('recusa o hash "%s"', async (hash) => {
    expect(await hasher.verify('abc', hash)).toBe(false);
  });
});

/** Trava a assinatura dos tokens, para que Django e Node os troquem entre si. */
describe('JoseTokenSigner', () => {
  const signer = new JoseTokenSigner(DJANGO_SECRET);

  /** Mesmos claims e segredo produzem o mesmo token, byte a byte. */
  it('assina exatamente como o Django', async () => {
    expect(await signer.sign(DJANGO_CLAIMS)).toBe(DJANGO_TOKEN);
  });

  /** Token do Django é aceito e devolve os claims. */
  it('verifica um token do Django', async () => {
    expect(await signer.verify(DJANGO_TOKEN)).toEqual(DJANGO_CLAIMS);
  });

  /** Assinatura de outro segredo, token expirado e texto solto são recusados. */
  it('recusa token inválido', async () => {
    const expired = await signer.sign({ ...DJANGO_CLAIMS, exp: 1700000001 });
    expect(await new JoseTokenSigner('outro-segredo').verify(DJANGO_TOKEN)).toBeNull();
    expect(await signer.verify(expired)).toBeNull();
    expect(await signer.verify('invalido')).toBeNull();
  });
});
