import type { Prisma } from '@prisma/client';
import type { Slice, Sort } from '../../application/listing.js';
import type { Criteria, EntityRepository } from '../../application/ports/entities.js';
import { AUDIT_FIELDS, type EntityDefinition, type FieldValue, type FieldValues, type ParentName } from '../../domain/core/entity.js';
import { readTimestamps, type RowTimestamps } from './timestamp-reader.js';

const MAX_INTEGER = 2_147_483_647;

/** Campo que ordena cada cadastro principal, usado ao ordenar pelo vínculo. */
const PARENT_SORT: Readonly<Record<ParentName, string>> = { collaborator: 'fullName', machine: 'model' };

type Row = Readonly<Record<string, unknown>> & { readonly id: bigint };

/** Operações do Prisma usadas aqui, iguais em todos os modelos. */
interface ModelDelegate {
  count(args: { where: object }): Promise<number>;
  findMany(args: { where: object; orderBy?: object[]; skip?: number; take?: number }): Promise<Row[]>;
  create(args: { data: object }): Promise<Row>;
  updateMany(args: { where: object; data: object }): Promise<{ count: number }>;
}

/**
 * Protege os curingas do `LIKE`, que o Prisma repassa ao banco.
 *
 * @param term - Termo de busca.
 * @returns Termo que só casa com ele mesmo.
 */
function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, '\\$&');
}

/**
 * Converte uma data para o tipo que o Prisma grava em coluna `date`.
 *
 * @param value - Data, ou `null`.
 * @returns Meia-noite UTC da data, ou `null`.
 */
function toDateColumn(value: FieldValue): Date | null {
  return value === null ? null : new Date(`${String(value)}T00:00:00Z`);
}

/** Um cadastro na sua tabela, com soft delete. */
export class PrismaEntityRepository implements EntityRepository {
  private readonly model: ModelDelegate;
  private readonly table: string;
  private readonly timestampFields: readonly string[];

  /**
   * @param prisma - Cliente Prisma.
   * @param definition - Cadastro atendido.
   */
  constructor(private readonly prisma: Prisma.TransactionClient, private readonly definition: EntityDefinition) {
    // Cada modelo do Prisma tem tipos próprios, sem um tipo comum que os una.
    this.model = prisma[definition.name] as unknown as ModelDelegate;
    this.table = `core_${definition.name.toLowerCase()}`;
    const own = Object.keys(definition.fields).filter((name) => definition.fields[name]?.type === 'timestamp');
    this.timestampFields = [...AUDIT_FIELDS, ...own];
  }

  /**
   * Conta os registros não removidos.
   *
   * @param criteria - Condições dos registros.
   * @returns Total de registros.
   */
  count(criteria: Criteria): Promise<number> {
    return this.model.count({ where: this.buildWhere(criteria) });
  }

  /**
   * Lê um trecho dos registros não removidos.
   *
   * @param criteria - Condições dos registros.
   * @param slice - Trecho e ordenação; vazia usa a do cadastro.
   * @returns Registros do trecho.
   */
  async list(criteria: Criteria, { offset, limit, sort }: Slice<string>): Promise<FieldValues[]> {
    const { defaultSort } = this.definition;
    const fallback: Sort<string>[] = defaultSort === null ? [] : [{ field: defaultSort, direction: 'asc' }];
    const orderBy = (sort.length > 0 ? sort : fallback).map((criterion) => this.buildOrder(criterion));
    return this.toRecords(await this.model.findMany({
      where: this.buildWhere(criteria), orderBy, skip: offset, take: limit,
    }));
  }

  /**
   * Busca um registro não removido.
   *
   * @param id - Id do registro.
   * @param criteria - Condições que ele também precisa atender.
   * @returns Registro, ou `null`.
   */
  async find(id: number, criteria: Criteria): Promise<FieldValues | null> {
    if (!Number.isSafeInteger(id)) return null;
    const rows = await this.model.findMany({ where: { ...this.buildWhere(criteria), id: BigInt(id) } });
    return (await this.toRecords(rows))[0] ?? null;
  }

  /**
   * Lê os registros não removidos de alguns cadastros principais, na ordem do
   * banco, como as relações do Django.
   *
   * @param parent - Cadastro principal.
   * @param ids - Ids dos cadastros principais.
   * @returns Registros de todos eles.
   */
  async listByParent(parent: ParentName, ids: readonly number[]): Promise<FieldValues[]> {
    const where = { deletedAt: null, [`${parent}Id`]: { in: ids.map(BigInt) } };
    return this.toRecords(await this.model.findMany({ where }));
  }

  /**
   * Informa se outro registro não removido já usa o valor.
   *
   * @param field - Campo consultado.
   * @param value - Valor exato.
   * @param exceptId - Registro ignorado na consulta, ou `null`.
   * @returns `true` se o valor está em uso.
   */
  async isTaken(field: string, value: FieldValue, exceptId: number | null): Promise<boolean> {
    const others = exceptId === null ? {} : { NOT: { id: BigInt(exceptId) } };
    return await this.model.count({ where: { deletedAt: null, [field]: value, ...others } }) > 0;
  }

  /**
   * Cria um registro.
   *
   * @param values - Todos os campos do cadastro e a auditoria.
   * @returns Registro criado.
   */
  async create(values: FieldValues): Promise<FieldValues> {
    const [record] = await this.toRecords([await this.model.create({ data: this.toColumns(values) })]);
    if (record) return record;
    throw new Error(`Registro recém-criado em "${this.table}" não foi encontrado; esperada 1 linha.`);
  }

  /**
   * Altera só os campos informados de um registro não removido.
   *
   * @param id - Id do registro.
   * @param values - Campos a gravar.
   * @returns Registro atualizado, ou `null` se não existir.
   */
  async update(id: number, values: FieldValues): Promise<FieldValues | null> {
    const where = { id: BigInt(id), deletedAt: null };
    const { count } = await this.model.updateMany({ where, data: this.toColumns(values) });
    if (count === 0) return null;
    return (await this.toRecords(await this.model.findMany({ where: { id: where.id } })))[0] ?? null;
  }

  /**
   * Monta a condição de consulta.
   *
   * @param criteria - Condições dos registros.
   * @returns Filtro do Prisma, que sempre exclui removidos.
   */
  private buildWhere({ equals, search }: Criteria): object {
    const { search: fields } = this.definition;
    const terms = fields.length === 0 ? [] : search.map((term) => ({
      OR: fields.map((field) => ({ [field]: { contains: escapeLike(term), mode: 'insensitive' } })),
    }));
    const exact = Object.entries(equals).map(([name, value]) => this.buildEquality(name, value));
    return { deletedAt: null, AND: [...exact, ...terms] };
  }

  /**
   * Compara um campo com um valor.
   *
   * @param name - Nome do campo.
   * @param value - Valor esperado.
   * @returns Filtro do Prisma; inteiro que não cabe na coluna não casa com nada.
   */
  private buildEquality(name: string, value: FieldValue): object {
    const isOutOfRange = this.definition.fields[name]?.type === 'integer' && Math.abs(Number(value)) > MAX_INTEGER;
    return isOutOfRange ? { id: { in: [] } } : this.toColumns({ [name]: value });
  }

  /**
   * Monta um critério de ordenação.
   *
   * @param criterion - Campo e direção; vínculo ordena pelo cadastro principal.
   * @returns Ordenação do Prisma.
   */
  private buildOrder({ field, direction }: Sort<string>): object {
    const definition = this.definition.fields[field];
    if (definition?.type !== 'reference') return { [field]: direction };
    return { [field]: { [PARENT_SORT[definition.to]]: direction } };
  }

  /**
   * Troca cada valor pela forma que o Prisma grava.
   *
   * @param values - Valores por campo.
   * @returns Valores nos nomes do Prisma.
   */
  private toColumns(values: FieldValues): Record<string, unknown> {
    return Object.fromEntries(Object.entries(values).map(([name, value]) => {
      const type = this.definition.fields[name]?.type;
      if (type === 'reference') return [`${name}Id`, BigInt(Number(value))];
      return [name, type === 'date' ? toDateColumn(value) : value];
    }));
  }

  /**
   * Converte linhas em registros, com os instantes em precisão total.
   *
   * @param rows - Linhas lidas pelo Prisma.
   * @returns Registros na mesma ordem.
   */
  private async toRecords(rows: readonly Row[]): Promise<FieldValues[]> {
    if (rows.length === 0) return [];
    const timestamps = await readTimestamps(this.prisma, this.table, this.timestampFields, rows.map(({ id }) => id));
    return rows.map((row) => this.toRecord(row, timestamps.get(row.id) ?? {}));
  }

  /**
   * Converte uma linha em registro.
   *
   * @param row - Linha lida pelo Prisma.
   * @param timestamps - Instantes da linha.
   * @returns Registro.
   */
  private toRecord(row: Row, timestamps: RowTimestamps): FieldValues {
    const own = Object.entries(this.definition.fields).map(([name, { type }]) => {
      if (type === 'reference') return [name, Number(row[`${name}Id`])];
      const value = row[name];
      return [name, value instanceof Date ? value.toISOString().slice(0, 10) : value];
    });
    return { id: Number(row.id), ...Object.fromEntries(own) as FieldValues, ...timestamps };
  }
}
