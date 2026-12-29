import type { PrismaClient, User as UserRow } from '@prisma/client';
import type { UserRepository } from '../../application/ports/auth.js';
import type { NewUser, User } from '../../domain/auth/user.js';

const MAX_ID = 2_147_483_647;

/**
 * Converte a linha de `auth_user` no usuário do domínio.
 *
 * @param row - Linha lida pelo Prisma.
 * @returns Usuário do domínio.
 */
function toUser(row: UserRow): User {
  const { id, username, email, isActive, isStaff } = row;
  return { id, username, email, isActive, isStaff, passwordHash: row.password };
}

/** Usuários na tabela `auth_user`. */
export class PrismaUserRepository implements UserRepository {
  /**
   * @param prisma - Cliente Prisma.
   */
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Busca um usuário por id.
   *
   * @param id - Id procurado.
   * @returns Usuário, ou `null` se não existir ou o id não couber na coluna.
   */
  async findById(id: number): Promise<User | null> {
    if (!Number.isInteger(id) || Math.abs(id) > MAX_ID) return null;
    const row = await this.prisma.user.findUnique({ where: { id } });
    return row && toUser(row);
  }

  /**
   * Busca um usuário por nome exato.
   *
   * @param username - Nome procurado.
   * @returns Usuário, ou `null` se não existir.
   */
  async findByUsername(username: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({ where: { username } });
    return row && toUser(row);
  }

  /**
   * Grava um usuário comum com os mesmos padrões do Django.
   *
   * @param user - Dados do usuário.
   * @returns Usuário gravado.
   */
  async create(user: NewUser): Promise<User> {
    const row = await this.prisma.user.create({
      data: {
        username: user.username,
        email: user.email,
        password: user.passwordHash,
        firstName: '',
        lastName: '',
        isActive: true,
        isStaff: false,
        isSuperuser: false,
        dateJoined: new Date(),
      },
    });
    return toUser(row);
  }
}
