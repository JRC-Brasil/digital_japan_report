import { randomUUID } from 'node:crypto';
import { deriveAccess, issueRefresh, rotateRefresh, type TokenClaims, type TokenLifetimes, type TokenType } from '../../domain/auth/token.js';
import { TokenError } from '../errors.js';
import type { TokenLedger, TokenSigner } from '../ports/auth.js';

/** Par de tokens entregue ao cliente. */
export interface TokenPair {
  readonly refresh: string;
  readonly access: string;
}

/**
 * Gera o identificador de um token: UUID em 32 dígitos hexadecimais.
 *
 * @returns Identificador único.
 */
function createJti(): string {
  return randomUUID().replaceAll('-', '');
}

/**
 * Lê o relógio no formato dos claims.
 *
 * @returns Instante atual em segundos Unix.
 */
function nowInSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

/** Emite, rotaciona e invalida tokens JWT compatíveis com o simplejwt. */
export class TokenService {
  /**
   * @param signer - Assinatura dos tokens.
   * @param ledger - Registro de tokens emitidos e invalidados.
   * @param lifetimes - Duração dos tokens.
   */
  constructor(
    private readonly signer: TokenSigner,
    private readonly ledger: TokenLedger,
    private readonly lifetimes: TokenLifetimes,
  ) {}

  /**
   * Emite o par de tokens de um login e registra o refresh.
   *
   * @param userId - Id do usuário autenticado.
   * @returns Par de tokens assinado.
   */
  async issue(userId: number): Promise<TokenPair> {
    const now = nowInSeconds();
    const claims = issueRefresh(userId, createJti(), now, this.lifetimes);
    const refresh = await this.signer.sign(claims);
    await this.ledger.recordIssued(refresh, claims, userId);
    return { refresh, access: await this.signAccess(claims, now) };
  }

  /**
   * Troca um refresh token por um novo par e invalida o recebido.
   *
   * Como no simplejwt, o refresh novo não é registrado como emitido.
   *
   * @param token - Refresh token recebido.
   * @returns Novo par de tokens.
   * @throws TokenError quando o token é recusado.
   */
  async rotate(token: string): Promise<TokenPair> {
    const claims = await this.verifyRefresh(token);
    const now = nowInSeconds();
    const access = await this.signAccess(claims, now);
    await this.ledger.blacklist(token, claims);
    const refresh = await this.signer.sign(rotateRefresh(claims, createJti(), now, this.lifetimes));
    return { refresh, access };
  }

  /**
   * Invalida um refresh token.
   *
   * @param token - Refresh token recebido.
   * @throws TokenError quando o token é recusado.
   */
  async revoke(token: string): Promise<void> {
    await this.ledger.blacklist(token, await this.verifyRefresh(token));
  }

  /**
   * Valida um access token.
   *
   * @param token - Access token recebido.
   * @returns Claims do token.
   * @throws TokenError quando o token é recusado.
   */
  async verifyAccess(token: string): Promise<TokenClaims> {
    return this.requireClaims(await this.decode(token), 'access');
  }

  /**
   * Valida um refresh token, conferindo antes se foi invalidado.
   *
   * @param token - Refresh token recebido.
   * @returns Claims do token.
   * @throws TokenError quando o token é recusado.
   */
  private async verifyRefresh(token: string): Promise<TokenClaims> {
    const claims = await this.decode(token);
    if (typeof claims.jti === 'string' && await this.ledger.isBlacklisted(claims.jti)) {
      throw new TokenError('Token is blacklisted');
    }
    return this.requireClaims(claims, 'refresh');
  }

  /**
   * Confere assinatura e validade do token.
   *
   * @param token - Token recebido.
   * @returns Claims decodificados.
   * @throws TokenError quando o token é inválido ou expirou.
   */
  private async decode(token: string): Promise<Readonly<Record<string, unknown>>> {
    const claims = await this.signer.verify(token);
    if (claims) return claims;
    throw new TokenError('Token is invalid or expired');
  }

  /**
   * Exige os claims do simplejwt, na mesma ordem de verificação.
   *
   * @param claims - Claims decodificados.
   * @param type - Tipo esperado do token.
   * @returns Claims validados.
   * @throws TokenError quando falta um claim ou o tipo é outro.
   */
  private requireClaims(claims: Readonly<Record<string, unknown>>, type: TokenType): TokenClaims {
    if (claims.exp === undefined) throw new TokenError("Token has no 'exp' claim");
    if (claims.jti === undefined) throw new TokenError('Token has no id');
    if (claims.token_type === undefined) throw new TokenError('Token has no type');
    if (claims.token_type !== type) throw new TokenError('Token has wrong type');
    return claims as unknown as TokenClaims;
  }

  /**
   * Assina o access token derivado de um refresh.
   *
   * @param refresh - Claims do refresh token.
   * @param now - Instante atual em segundos Unix.
   * @returns Access token assinado.
   */
  private signAccess(refresh: TokenClaims, now: number): Promise<string> {
    return this.signer.sign(deriveAccess(refresh, createJti(), now, this.lifetimes));
  }
}
