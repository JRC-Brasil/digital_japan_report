import type { Timestamp } from '../shared/timestamp.js';

/** Metadados de um relatório de compliance exigido pela matriz japonesa. */
export interface Report {
  readonly id: number;
  /** Identificador de dois caracteres, como `08`. */
  readonly number: string;
  readonly name: string;
  readonly nameJp: string;
  readonly category: string;
  /** `pending`, `generated` ou `sent`. */
  readonly status: string;
  readonly lastGenerated: Timestamp | null;
}

/** Campo pelo qual a lista de relatórios pode ser ordenada. */
export type ReportSortField = keyof Report;
