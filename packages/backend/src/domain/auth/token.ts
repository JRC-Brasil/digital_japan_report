/** Tipo do token JWT, gravado no claim `token_type`. */
export type TokenType = 'access' | 'refresh';

/** Claims de um token, no formato do simplejwt. Datas em segundos Unix. */
export interface TokenClaims {
  readonly token_type: TokenType;
  readonly exp: number;
  readonly iat: number;
  readonly jti: string;
  readonly [claim: string]: unknown;
}

/** Duração dos tokens, em segundos. */
export interface TokenLifetimes {
  readonly access: number;
  readonly refresh: number;
}

/**
 * Cria os claims do refresh token emitido no login.
 *
 * @param userId - Id do usuário autenticado.
 * @param jti - Identificador único do token.
 * @param now - Instante atual em segundos Unix.
 * @param lifetimes - Duração dos tokens.
 * @returns Claims do refresh token.
 */
export function issueRefresh(userId: number, jti: string, now: number, lifetimes: TokenLifetimes): TokenClaims {
  return { token_type: 'refresh', exp: now + lifetimes.refresh, iat: now, jti, user_id: userId };
}

/**
 * Deriva o access token de um refresh token.
 *
 * Como no simplejwt, copia os demais claims do refresh, inclusive o `iat`:
 * após uma rotação, o access herda o `iat` do refresh recebido.
 *
 * @param refresh - Claims do refresh token.
 * @param jti - Identificador único do access token.
 * @param now - Instante atual em segundos Unix.
 * @param lifetimes - Duração dos tokens.
 * @returns Claims do access token.
 */
export function deriveAccess(refresh: TokenClaims, jti: string, now: number, lifetimes: TokenLifetimes): TokenClaims {
  return { ...refresh, token_type: 'access', exp: now + lifetimes.access, jti };
}

/**
 * Rotaciona um refresh token, preservando os claims do usuário.
 *
 * @param refresh - Claims do refresh token recebido.
 * @param jti - Identificador único do novo token.
 * @param now - Instante atual em segundos Unix.
 * @param lifetimes - Duração dos tokens.
 * @returns Claims do novo refresh token.
 */
export function rotateRefresh(refresh: TokenClaims, jti: string, now: number, lifetimes: TokenLifetimes): TokenClaims {
  return { ...refresh, exp: now + lifetimes.refresh, iat: now, jti };
}
