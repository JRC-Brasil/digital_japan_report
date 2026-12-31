import { errors, jwtVerify, SignJWT } from 'jose';
import type { TokenSigner } from '../../application/ports/auth.js';
import type { TokenClaims } from '../../domain/auth/token.js';

const ALGORITHM = 'HS256';

/** Assina tokens HS256 com a mesma `SECRET_KEY` do Django. */
export class JoseTokenSigner implements TokenSigner {
  private readonly key: Uint8Array;

  /**
   * @param secretKey - Valor de `SECRET_KEY`.
   */
  constructor(secretKey: string) {
    this.key = new TextEncoder().encode(secretKey);
  }

  /**
   * Assina os claims.
   *
   * @param claims - Claims completos do token.
   * @returns Token JWT.
   */
  sign(claims: TokenClaims): Promise<string> {
    return new SignJWT({ ...claims }).setProtectedHeader({ alg: ALGORITHM, typ: 'JWT' }).sign(this.key);
  }

  /**
   * Confere assinatura e validade.
   *
   * @param token - Token recebido.
   * @returns Claims, ou `null` quando o token é inválido ou expirou.
   */
  async verify(token: string): Promise<Readonly<Record<string, unknown>> | null> {
    try {
      return (await jwtVerify(token, this.key, { algorithms: [ALGORITHM] })).payload;
    } catch (error) {
      if (error instanceof errors.JOSEError) return null;
      throw error;
    }
  }
}
