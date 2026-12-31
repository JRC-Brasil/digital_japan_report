import type { PrismaClient } from '@prisma/client';
import type { PasswordHasher } from '../../application/ports/auth.js';
import { hasNoData, loadFixture, type FixtureRecord } from './fixture-loader.js';

const ADMIN = { username: 'admin', email: 'admin@jrc.com', password: 'admin123' };
const SEED_TIMEOUT_MS = 60_000;

/** O que a carga inicial gravou. */
export interface SeedResult {
  readonly isFixtureLoaded: boolean;
  readonly isAdminCreated: boolean;
}

/** Carga inicial do banco de desenvolvimento. Repetir não altera dados existentes. */
export class DevelopmentSeeder {
  /**
   * @param prisma - Cliente Prisma.
   * @param hasher - Gerador do hash de senha.
   */
  constructor(private readonly prisma: PrismaClient, private readonly hasher: PasswordHasher) {}

  /**
   * Carrega os dados de exemplo em banco vazio e cria o administrador que faltar.
   *
   * @param records - Registros da fixture.
   * @returns O que foi gravado.
   */
  async run(records: readonly FixtureRecord[]): Promise<SeedResult> {
    return { isFixtureLoaded: await this.loadRecords(records), isAdminCreated: await this.createAdmin() };
  }

  /**
   * Carrega a fixture em uma transação, só com todas as tabelas vazias.
   *
   * @param records - Registros da fixture.
   * @returns Se a fixture foi carregada.
   */
  private loadRecords(records: readonly FixtureRecord[]): Promise<boolean> {
    return this.prisma.$transaction(async (client) => {
      if (!await hasNoData(client, records)) return false;
      await loadFixture(client, records);
      return true;
    }, { timeout: SEED_TIMEOUT_MS });
  }

  /**
   * Cria o superusuário de desenvolvimento.
   *
   * @returns `false` quando já existe um usuário com esse nome.
   */
  private async createAdmin(): Promise<boolean> {
    const { username, email, password } = ADMIN;
    if (await this.prisma.user.findUnique({ where: { username } })) return false;
    await this.prisma.user.create({
      data: {
        username, email, password: await this.hasher.hash(password), firstName: '', lastName: '',
        isActive: true, isStaff: true, isSuperuser: true, dateJoined: new Date(),
      },
    });
    return true;
  }
}
