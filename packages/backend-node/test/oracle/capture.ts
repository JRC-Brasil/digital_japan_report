import { writeFile } from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';
import { ScenarioRunner, type Observation } from './runner.js';
import { SCENARIOS } from './scenarios.js';

const OUTPUT = new URL('../fixtures/oracle-catalog.json', import.meta.url);

/**
 * Lê uma variável obrigatória da captura.
 *
 * @param name - Nome da variável de ambiente.
 * @returns Valor definido.
 * @throws Error quando a variável está ausente.
 */
function requireEnvironment(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} ausente: aponte para o Django isolado e recém-semeado.`);
  return value;
}

/**
 * Decodifica uma parte do JWT sem validar a assinatura.
 *
 * @param token - Token JWT.
 * @param index - 0 para o header, 1 para os claims.
 * @returns Objeto JSON da parte.
 */
function decodePart(token: string, index: 0 | 1): Record<string, unknown> {
  const part = token.split('.')[index] ?? '';
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as Record<string, unknown>;
}

/**
 * Descreve como o simplejwt grava tokens e como o Django grava senhas.
 *
 * Nenhum token, senha ou hash vai para o catálogo: só formato e metadados.
 *
 * @param prisma - Cliente conectado ao banco do oráculo.
 * @returns Formato das linhas persistidas.
 */
async function describePersistence(prisma: PrismaClient): Promise<object> {
  const rows = await prisma.outstandingToken.findMany({ include: { blacklistedToken: true }, orderBy: { id: 'asc' } });
  const user = await prisma.user.findFirstOrThrow({ where: { username: 'registrado' } });
  const [algorithm, iterations, salt] = user.password.split('$');
  const outstandingTokens = rows.map((row) => {
    const { exp, iat, jti, ...claims } = decodePart(row.token, 1);
    return {
      header: decodePart(row.token, 0),
      claims,
      lifetimeSeconds: Number(exp) - Number(iat),
      jtiMatchesColumn: jti === row.jti,
      jtiFormat: /^[0-9a-f]{32}$/.test(row.jti) ? '32 hex' : 'outro',
      userId: row.userId,
      hasCreatedAt: row.createdAt !== null,
      expiresAtMatchesExp: Math.floor(row.expiresAt.getTime() / 1000) === Number(exp),
      blacklisted: row.blacklistedToken !== null,
    };
  });
  return {
    outstandingTokens,
    passwordHash: { algorithm, iterations: Number(iterations), saltLength: salt?.length },
    registeredUser: {
      isActive: user.isActive,
      isStaff: user.isStaff,
      isSuperuser: user.isSuperuser,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      hasLastLogin: user.lastLogin !== null,
    },
  };
}

/** Executa os cenários contra o Django e grava o catálogo versionado. */
async function main(): Promise<void> {
  const runner = new ScenarioRunner(requireEnvironment('ORACLE_URL'));
  const prisma = new PrismaClient({ datasourceUrl: requireEnvironment('DATABASE_URL') });
  const responses: Observation[] = [];
  await runner.prepare();
  for (const scenario of SCENARIOS) responses.push(await runner.run(scenario));
  const persistence = await describePersistence(prisma);
  await prisma.$disconnect();
  await writeFile(OUTPUT, `${JSON.stringify({ responses, persistence }, null, 2)}\n`);
  console.log(`${responses.length} respostas gravadas em ${OUTPUT.pathname}`);
}

await main();
