import type { Prisma } from '@prisma/client';

/** Registro no formato de fixture do Django. */
export interface FixtureRecord {
  readonly model: string;
  readonly pk: number;
  readonly fields: Readonly<Record<string, unknown>>;
}

const MODEL_NAME = /^[a-z]+\.[a-z]+$/;

/**
 * Converte o modelo do Django no nome da tabela.
 *
 * @param record - Registro da fixture.
 * @returns Nome da tabela, como `core_machine`.
 * @throws Error quando o modelo não está no formato `app.modelo`.
 */
function toTable({ model }: FixtureRecord): string {
  if (!MODEL_NAME.test(model)) throw new Error(`Modelo "${model}" inválido na fixture. Formato esperado: app.modelo.`);
  return model.replace('.', '_');
}

/**
 * Lista as tabelas usadas pela fixture, sem repetição.
 *
 * @param records - Registros da fixture.
 * @returns Nomes das tabelas.
 */
function listTables(records: readonly FixtureRecord[]): string[] {
  return [...new Set(records.map(toTable))];
}

/**
 * Grava um registro com o id da fixture.
 *
 * @param client - Cliente ou transação do Prisma.
 * @param record - Registro da fixture.
 */
async function insertRecord(client: Prisma.TransactionClient, record: FixtureRecord): Promise<void> {
  const table = toTable(record);
  const { collaborator, machine, software, ...columns } = record.fields;
  const row = { id: record.pk, ...columns, collaborator_id: collaborator, machine_id: machine, software_id: software };
  const query = `INSERT INTO ${table} SELECT * FROM jsonb_populate_record(NULL::${table}, $1::jsonb)`;
  await client.$executeRawUnsafe(query, JSON.stringify(row));
}

/**
 * Carrega a fixture e ajusta as sequências para depois do último id gravado.
 *
 * @param client - Cliente ou transação do Prisma, com as tabelas vazias.
 * @param records - Registros, na ordem em que as chaves estrangeiras permitem gravar.
 */
export async function loadFixture(client: Prisma.TransactionClient, records: readonly FixtureRecord[]): Promise<void> {
  for (const record of records) await insertRecord(client, record);
  for (const table of listTables(records)) {
    await client.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('${table}', 'id'), (SELECT max(id) FROM ${table}))`);
  }
}

/**
 * Confere se nenhuma tabela da fixture tem registro, contando os removidos.
 *
 * @param client - Cliente ou transação do Prisma.
 * @param records - Registros da fixture.
 * @returns `true` só quando todas estão vazias.
 */
export async function hasNoData(client: Prisma.TransactionClient, records: readonly FixtureRecord[]): Promise<boolean> {
  const checks = listTables(records).map((table) => `EXISTS (SELECT 1 FROM ${table})`);
  const [found] = await client.$queryRawUnsafe<{ filled: boolean }[]>(`SELECT ${checks.join(' OR ')} AS filled`);
  return found?.filled === false;
}
