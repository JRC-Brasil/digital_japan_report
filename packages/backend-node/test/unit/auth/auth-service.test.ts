import { beforeEach, describe, expect, it } from 'vitest';
import type { PasswordHasher, TokenLedger, UserRepository } from '../../../src/application/ports/auth.js';
import { AuthService } from '../../../src/application/services/auth-service.js';
import { TokenService } from '../../../src/application/services/token-service.js';
import type { TokenClaims } from '../../../src/domain/auth/token.js';
import type { NewUser, User } from '../../../src/domain/auth/user.js';
import { JoseTokenSigner } from '../../../src/infrastructure/auth/jose-token-signer.js';

/** Repositório de usuários em memória. */
class FakeUsers implements UserRepository {
  readonly rows: User[] = [];
  /** Busca por id. */
  async findById(id: number): Promise<User | null> { return this.rows.find((user) => user.id === id) ?? null; }
  /** Busca por nome exato. */
  async findByUsername(username: string): Promise<User | null> {
    return this.rows.find((user) => user.username === username) ?? null;
  }
  /** Grava com o próximo id. */
  async create(user: NewUser): Promise<User> {
    const created = { ...user, id: this.rows.length + 1, isActive: true, isStaff: false };
    this.rows.push(created);
    return created;
  }
}

/** Hash falso e reversível, que conta quantas vezes foi calculado. */
class FakeHasher implements PasswordHasher {
  calls = 0;
  /** Marca a senha com um prefixo. */
  async hash(password: string): Promise<string> { this.calls += 1; return `hash:${password}`; }
  /** Compara com a senha marcada. */
  async verify(password: string, hash: string): Promise<boolean> { this.calls += 1; return hash === `hash:${password}`; }
}

/** Registro de tokens em memória. */
class FakeLedger implements TokenLedger {
  readonly issued: string[] = [];
  readonly revoked = new Set<string>();
  /** Guarda o jti emitido. */
  async recordIssued(_token: string, claims: TokenClaims): Promise<void> { this.issued.push(claims.jti); }
  /** Guarda o jti invalidado. */
  async blacklist(_token: string, claims: TokenClaims): Promise<void> { this.revoked.add(claims.jti); }
  /** Consulta o jti. */
  async isBlacklisted(jti: string): Promise<boolean> { return this.revoked.has(jti); }
}

/** Regras de login, sessão e registro, sem banco nem HTTP. */
describe('AuthService', () => {
  const signer = new JoseTokenSigner('segredo-de-teste');
  let users: FakeUsers;
  let hasher: FakeHasher;
  let ledger: FakeLedger;
  let auth: AuthService;

  /** Começa cada teste com a usuária `ana`. */
  beforeEach(async () => {
    users = new FakeUsers();
    hasher = new FakeHasher();
    ledger = new FakeLedger();
    auth = new AuthService(users, hasher, new TokenService(signer, ledger, { access: 1800, refresh: 86_400 }));
    await auth.register({ username: 'ana', email: 'ana@JRC.com', password: 'segredo1' });
  });

  /** O registro nunca cria staff e guarda só o hash. */
  it('registra usuário comum com senha em hash', () => {
    expect(users.rows[0]).toEqual({
      id: 1, username: 'ana', email: 'ana@jrc.com', passwordHash: 'hash:segredo1', isActive: true, isStaff: false,
    });
  });

  /** O access token emitido identifica quem fez login. */
  it('faz login e reconhece o access token', async () => {
    const { access } = await auth.login('ana', 'segredo1');
    expect((await auth.authenticate(access)).username).toBe('ana');
    expect(ledger.issued).toHaveLength(1);
  });

  /** Nome inexistente também paga o custo do hash. */
  it('recusa credencial errada sem revelar se o nome existe', async () => {
    const message = 'No active account found with the given credentials';
    await expect(auth.login('ana', 'errada')).rejects.toThrow(message);
    const before = hasher.calls;
    await expect(auth.login('ninguem', 'errada')).rejects.toThrow(message);
    expect(hasher.calls).toBe(before + 1);
  });

  /** Usuário desativado perde o login e os tokens já emitidos. */
  it('recusa usuário inativo', async () => {
    const { access } = await auth.login('ana', 'segredo1');
    users.rows[0] = { ...users.rows[0]!, isActive: false };
    await expect(auth.login('ana', 'segredo1')).rejects.toThrow('No active account');
    await expect(auth.authenticate(access)).rejects.toMatchObject({ extra: { code: 'user_inactive' } });
  });

  /** Refresh usado uma vez não serve de novo, e o novo não é registrado como emitido. */
  it('rotaciona o refresh e invalida o anterior', async () => {
    const first = await auth.login('ana', 'segredo1');
    const second = await auth.refresh(first.refresh);
    await expect(auth.refresh(first.refresh)).rejects.toThrow('Token is blacklisted');
    await expect(auth.refresh(second.refresh)).resolves.toHaveProperty('access');
    expect(ledger.issued).toHaveLength(1);
  });

  /** Logout invalida o refresh; repetir devolve o mesmo erro do Django. */
  it('invalida o refresh no logout', async () => {
    const { refresh } = await auth.login('ana', 'segredo1');
    await auth.logout(refresh);
    await expect(auth.logout(refresh)).rejects.toMatchObject({ message: 'Token is blacklisted', extra: { code: 'token_not_valid' } });
  });

  /** Token assinado, mas sem um claim exigido, é recusado com o motivo do simplejwt. */
  it.each([
    [{ exp: undefined }, "Token has no 'exp' claim"],
    [{ jti: undefined }, 'Token has no id'],
    [{ token_type: undefined }, 'Token has no type'],
    [{ token_type: 'refresh' }, 'Token has wrong type'],
  ])('recusa access token com %o', async (change, message) => {
    const claims = { token_type: 'access', exp: 4102444800, iat: 1, jti: 'a', user_id: 1, ...change };
    const token = await signer.sign(claims as unknown as TokenClaims);
    await expect(auth.authenticate(token)).rejects.toMatchObject({ extra: { messages: [{ message }] } });
  });

  /** Usuário apagado e token sem dono têm respostas próprias. */
  it('recusa token sem usuário correspondente', async () => {
    const claims = { token_type: 'access', exp: 4102444800, iat: 1, jti: 'a' } as const;
    await expect(auth.authenticate(await signer.sign({ ...claims, user_id: 99 }))).rejects.toThrow('User not found');
    await expect(auth.authenticate(await signer.sign(claims)))
      .rejects.toThrow('Token contained no recognizable user identification');
  });
});
