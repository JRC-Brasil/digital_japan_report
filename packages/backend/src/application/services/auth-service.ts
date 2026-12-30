import { normalizeEmail, normalizeUsername, type User } from '../../domain/auth/user.js';
import { AuthenticationError, TokenError } from '../errors.js';
import type { PasswordHasher, UserRepository } from '../ports/auth.js';
import type { TokenPair, TokenService } from './token-service.js';

/** Dados validados para criar um usuário comum. */
export interface Registration {
  readonly username: string;
  readonly email: string;
  readonly password: string;
}

/** Login, sessão JWT e registro de usuários. */
export class AuthService {
  /**
   * @param users - Repositório de usuários.
   * @param hasher - Hash de senha compatível com o Django.
   * @param tokens - Emissão e validação de tokens.
   */
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  /**
   * Autentica um usuário ativo e emite os tokens.
   *
   * @param username - Nome de usuário.
   * @param password - Senha em texto puro.
   * @returns Par de tokens.
   * @throws AuthenticationError quando a credencial é recusada.
   */
  async login(username: string, password: string): Promise<TokenPair> {
    const user = await this.users.findByUsername(username);
    const accepted = await this.checkPassword(user, password);
    if (user?.isActive && accepted) return this.tokens.issue(user.id);
    throw new AuthenticationError('No active account found with the given credentials');
  }

  /**
   * Troca um refresh token por um novo par.
   *
   * @param refresh - Refresh token recebido.
   * @returns Novo par de tokens.
   * @throws AuthenticationError quando o token é recusado.
   */
  refresh(refresh: string): Promise<TokenPair> {
    return this.exposeTokenError(this.tokens.rotate(refresh));
  }

  /**
   * Invalida um refresh token.
   *
   * @param refresh - Refresh token recebido.
   * @throws AuthenticationError quando o token é recusado.
   */
  logout(refresh: string): Promise<void> {
    return this.exposeTokenError(this.tokens.revoke(refresh));
  }

  /**
   * Identifica o usuário dono de um access token.
   *
   * @param token - Access token recebido.
   * @returns Usuário ativo.
   * @throws AuthenticationError quando o token ou o usuário é recusado.
   */
  async authenticate(token: string): Promise<User> {
    const userId = await this.readUserId(token);
    const user = await this.users.findById(userId);
    if (!user) throw new AuthenticationError('User not found', { code: 'user_not_found' });
    if (!user.isActive) throw new AuthenticationError('User is inactive', { code: 'user_inactive' });
    return user;
  }

  /**
   * Informa se um nome de usuário já existe.
   *
   * @param username - Nome consultado.
   * @returns `true` quando o nome já está em uso.
   */
  async isUsernameTaken(username: string): Promise<boolean> {
    return (await this.users.findByUsername(username)) !== null;
  }

  /**
   * Cria um usuário comum, sem acesso de staff.
   *
   * @param registration - Dados já validados.
   * @returns Usuário criado.
   */
  async register(registration: Registration): Promise<User> {
    return this.users.create({
      username: normalizeUsername(registration.username),
      email: normalizeEmail(registration.email),
      passwordHash: await this.hasher.hash(registration.password),
    });
  }

  /**
   * Confere a senha. Sem usuário, calcula um hash do mesmo jeito, para que
   * o tempo de resposta não revele quais nomes existem.
   *
   * @param user - Usuário encontrado, ou `null`.
   * @param password - Senha em texto puro.
   * @returns `true` quando a senha confere.
   */
  private async checkPassword(user: User | null, password: string): Promise<boolean> {
    if (user) return this.hasher.verify(password, user.passwordHash);
    await this.hasher.hash(password);
    return false;
  }

  /**
   * Lê o id do usuário de um access token.
   *
   * @param token - Access token recebido.
   * @returns Id do usuário.
   * @throws AuthenticationError quando o token é recusado ou não identifica o usuário.
   */
  private async readUserId(token: string): Promise<number> {
    const claims = await this.tokens.verifyAccess(token).catch((error: unknown) => {
      if (!(error instanceof TokenError)) throw error;
      const messages = [{ token_class: 'AccessToken', token_type: 'access', message: error.message }];
      throw new AuthenticationError('Given token not valid for any token type', { code: 'token_not_valid', messages });
    });
    if (claims.user_id !== undefined) return Number(claims.user_id);
    throw new AuthenticationError('Token contained no recognizable user identification', { code: 'token_not_valid' });
  }

  /**
   * Converte a recusa de um token em erro de autenticação.
   *
   * @param operation - Operação sobre o token.
   * @returns Resultado da operação.
   * @throws AuthenticationError quando o token é recusado.
   */
  private async exposeTokenError<T>(operation: Promise<T>): Promise<T> {
    try {
      return await operation;
    } catch (error) {
      if (!(error instanceof TokenError)) throw error;
      throw new AuthenticationError(error.message, { code: 'token_not_valid' });
    }
  }
}
