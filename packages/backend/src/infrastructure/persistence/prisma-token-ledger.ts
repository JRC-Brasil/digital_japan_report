import type { PrismaClient } from '@prisma/client';
import type { TokenLedger } from '../../application/ports/auth.js';
import type { TokenClaims } from '../../domain/auth/token.js';

/**
 * Converte segundos Unix em data.
 *
 * @param seconds - Instante de um claim.
 * @returns Data equivalente.
 */
function fromEpoch(seconds: number): Date {
  return new Date(seconds * 1000);
}

/** Tokens nas tabelas `token_blacklist_*`, no formato do simplejwt. */
export class PrismaTokenLedger implements TokenLedger {
  /**
   * @param prisma - Cliente Prisma.
   */
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Registra o refresh token emitido em um login.
   *
   * @param token - Token assinado.
   * @param claims - Claims do token.
   * @param userId - Dono do token.
   */
  async recordIssued(token: string, claims: TokenClaims, userId: number): Promise<void> {
    await this.prisma.outstandingToken.create({
      data: { token, jti: claims.jti, userId, createdAt: new Date(), expiresAt: fromEpoch(claims.exp) },
    });
  }

  /**
   * Invalida um refresh token.
   *
   * Token rotacionado não foi registrado na emissão; nesse caso a linha nasce
   * aqui, sem usuário nem data de criação, como no simplejwt.
   *
   * @param token - Token assinado.
   * @param claims - Claims do token.
   */
  async blacklist(token: string, claims: TokenClaims): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const { id: tokenId } = await transaction.outstandingToken.upsert({
        where: { jti: claims.jti },
        create: { token, jti: claims.jti, expiresAt: fromEpoch(claims.exp) },
        update: {},
      });
      await transaction.blacklistedToken.upsert({
        where: { tokenId },
        create: { tokenId, blacklistedAt: new Date() },
        update: {},
      });
    });
  }

  /**
   * Informa se um token foi invalidado.
   *
   * @param jti - Identificador do token.
   * @returns `true` quando o token está na blacklist.
   */
  async isBlacklisted(jti: string): Promise<boolean> {
    const found = await this.prisma.blacklistedToken.findFirst({ where: { token: { jti } }, select: { id: true } });
    return found !== null;
  }
}
