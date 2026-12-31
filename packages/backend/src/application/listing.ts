/** Critério de ordenação. */
export interface Sort<Field extends string> {
  readonly field: Field;
  readonly direction: 'asc' | 'desc';
}

/** Trecho ordenado de uma lista. */
export interface Slice<Field extends string> {
  readonly offset: number;
  readonly limit: number;
  /** Vazio usa a ordem padrão do recurso. */
  readonly sort: readonly Sort<Field>[];
}

/** Lista que pode ser contada e lida em trechos. */
export interface Listing<Item, Field extends string> {
  count(): Promise<number>;
  list(slice: Slice<Field>): Promise<Item[]>;
}
