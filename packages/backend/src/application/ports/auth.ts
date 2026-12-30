import type { TokenClaims } from '../../domain/auth/token.js';
import type { NewUser, User } from '../../domain/auth/user.js';

/** Acesso aos usuários do sistema. */
export interface UserRepository {
  findById(id: number): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
  create(user: NewUser): Promise<User>;
}

/** Registro dos refresh tokens emitidos e invalidados. */
export interface TokenLedger {
  /** Registra o refresh token emitido em um login. */
  recordIssued(token: string, claims: TokenClaims, userId: number): Promise<void>;
  /** Invalida um refresh token, registrando-o antes se ainda não existir. */
  blacklist(token: string, claims: TokenClaims): Promise<void>;
  isBlacklisted(jti: string): Promise<boolean>;
}

/** Hash de senha compatível com o Django. */
export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}

/** Assinatura e verificação de tokens JWT. */
export interface TokenSigner {
  sign(claims: TokenClaims): Promise<string>;
  /**
   * Confere assinatura e validade.
   *
   * @returns Claims ainda sem conferir quais existem, ou `null` se o token for inválido.
   */
  verify(token: string): Promise<Readonly<Record<string, unknown>> | null>;
}
