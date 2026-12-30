import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { PrismaClient } from '@prisma/client';
import { composeApp } from '../../src/composition.js';
import type { AppConfig } from '../../src/config.js';
import { DjangoPasswordHasher } from '../../src/infrastructure/auth/django-password-hasher.js';
import { createLogger } from '../../src/infrastructure/logging/logger.js';
import { createPrismaClient } from '../../src/infrastructure/persistence/prisma-client.js';
import { loadTestConfig } from './test-database.js';

/** Resposta JSON de uma chamada de teste. */
export interface JsonResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly body: Record<string, unknown>;
}

/** Backend completo em uma porta livre, ligado ao banco de teste. */
export class TestServer {
  private constructor(readonly config: AppConfig, readonly prisma: PrismaClient, private readonly server: Server) {}

  /**
   * Sobe o backend.
   *
   * @param overrides - Configurações trocadas para o teste.
   * @param createClient - Criação do cliente do banco, para testes que o observam.
   * @returns Servidor pronto para receber chamadas.
   */
  static async start(overrides: Partial<AppConfig> = {}, createClient = createPrismaClient): Promise<TestServer> {
    const config: AppConfig = {
      ...loadTestConfig(),
      debug: true,
      allowedHosts: ['localhost'],
      corsAllowedOrigins: ['http://localhost:8080'],
      ...overrides,
    };
    const prisma = createClient(config.database);
    const server = composeApp(config, prisma, createLogger('silent')).listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    return new TestServer(config, prisma, server);
  }

  /** Endereço do backend de teste. */
  get baseUrl(): string {
    return `http://localhost:${(this.server.address() as AddressInfo).port}`;
  }

  /** Fecha a porta e a conexão com o banco. */
  async stop(): Promise<void> {
    await new Promise((resolve) => this.server.close(resolve));
    await this.prisma.$disconnect();
  }

  /**
   * Envia uma requisição JSON.
   *
   * @param method - Verbo HTTP.
   * @param path - Caminho da API.
   * @param options - Corpo e access token.
   * @returns Resposta com o corpo interpretado; vazio vira `{}`.
   */
  async call(method: string, path: string, options: { body?: unknown; token?: string } = {}): Promise<JsonResponse> {
    const response = await fetch(this.baseUrl + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    });
    const text = await response.text();
    const body = (text === '' ? {} : JSON.parse(text)) as Record<string, unknown>;
    return { status: response.status, headers: response.headers, body };
  }

  /**
   * Cria um usuário direto no banco.
   *
   * @param username - Nome do usuário.
   * @param password - Senha em texto puro.
   * @param flags - Permissões e e-mail diferentes do padrão.
   * @returns Id do usuário.
   */
  async createUser(
    username: string,
    password: string,
    flags: { isStaff?: boolean; isActive?: boolean; email?: string } = {},
  ): Promise<number> {
    const { id } = await this.prisma.user.create({
      data: {
        username, password: await new DjangoPasswordHasher().hash(password), email: '', firstName: '', lastName: '',
        isActive: true, isStaff: false, isSuperuser: false, dateJoined: new Date(), ...flags,
      },
    });
    return id;
  }

  /**
   * Faz login e devolve os tokens.
   *
   * @param username - Nome do usuário.
   * @param password - Senha em texto puro.
   * @returns Par de tokens.
   */
  async login(username: string, password: string): Promise<{ access: string; refresh: string }> {
    const { status, body } = await this.call('POST', '/api/auth/login/', { body: { username, password } });
    if (status !== 200) throw new Error(`Login de "${username}" devolveu ${status}; esperado 200.`);
    return body as { access: string; refresh: string };
  }
}
