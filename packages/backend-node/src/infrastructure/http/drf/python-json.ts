const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][-+]?\d+)?/;
const CONSTANTS = ['null', 'true', 'false'];
const NON_FINITE = ['NaN', 'Infinity', '-Infinity'];
const WHITESPACE = new Set([' ', '\t', '\n', '\r']);
const ESCAPES = new Set(['"', '\\', '/', 'b', 'f', 'n', 'r', 't']);
const MISSING_KEY = 'Expecting property name enclosed in double quotes';

/** Motivo pelo qual o texto não é JSON, nas palavras do Python. */
class JsonFault extends Error {}

/**
 * Percorre um JSON inválido até o ponto em que o Python desistiria.
 *
 * Trabalha com code points porque o Python conta posições assim.
 */
class FaultLocator {
  private readonly characters: readonly string[];
  private position = 0;

  /**
   * @param text - JSON inválido.
   */
  constructor(text: string) {
    this.characters = Array.from(text);
  }

  /** Lê o documento inteiro e lança o primeiro erro encontrado. */
  scan(): void {
    if (this.current() === '\uFEFF') this.fail('Unexpected UTF-8 BOM (decode using utf-8-sig)');
    this.skipWhitespace();
    this.scanValue();
    this.skipWhitespace();
    if (this.current() !== undefined) this.fail('Extra data');
  }

  /**
   * Lê o caractere atual.
   *
   * @returns Caractere, ou `undefined` no fim do texto.
   */
  private current(): string | undefined {
    return this.characters[this.position];
  }

  /**
   * Interrompe a leitura com a posição no formato do Python.
   *
   * @param reason - Motivo do erro.
   * @param position - Posição do erro.
   */
  private fail(reason: string, position = this.position): never {
    const before = this.characters.slice(0, position);
    const line = before.filter((character) => character === '\n').length + 1;
    const column = position - before.lastIndexOf('\n');
    throw new JsonFault(`${reason}: line ${line} column ${column} (char ${position})`);
  }

  /** Avança sobre espaços em branco. */
  private skipWhitespace(): void {
    while (WHITESPACE.has(this.current() ?? '')) this.position += 1;
  }

  /** Lê um valor de qualquer tipo. */
  private scanValue(): void {
    if (this.current() === '"') return this.scanString();
    if (this.current() === '{') return this.scanContainer('}', () => this.scanPair());
    if (this.current() === '[') return this.scanContainer(']', () => this.scanValue());
    this.scanScalar();
  }

  /** Lê um número ou uma constante. */
  private scanScalar(): void {
    const rest = this.characters.slice(this.position, this.position + 400).join('');
    const constant = NON_FINITE.find((name) => rest.startsWith(name));
    if (constant) throw new JsonFault(`Out of range float values are not JSON compliant: '${constant}'`);
    const token = CONSTANTS.find((name) => rest.startsWith(name)) ?? NUMBER.exec(rest)?.[0];
    if (!token) this.fail('Expecting value');
    this.position += token.length;
  }

  /**
   * Lê um objeto ou uma lista.
   *
   * @param closing - Caractere que encerra o contêiner.
   * @param scanItem - Leitura de um item.
   */
  private scanContainer(closing: string, scanItem: () => void): void {
    this.position += 1;
    this.skipWhitespace();
    if (this.current() !== closing) this.scanItems(closing, scanItem);
    this.position += 1;
  }

  /**
   * Lê itens separados por vírgula, parando no caractere de fechamento.
   *
   * @param closing - Caractere que encerra o contêiner.
   * @param scanItem - Leitura de um item.
   */
  private scanItems(closing: string, scanItem: () => void): void {
    for (;;) {
      scanItem();
      this.skipWhitespace();
      if (this.current() === closing) return;
      if (this.current() !== ',') this.fail("Expecting ',' delimiter");
      this.position += 1;
      this.skipWhitespace();
    }
  }

  /** Lê um par chave e valor. */
  private scanPair(): void {
    if (this.current() !== '"') this.fail(MISSING_KEY);
    this.scanString();
    this.skipWhitespace();
    if (this.current() !== ':') this.fail("Expecting ':' delimiter");
    this.position += 1;
    this.skipWhitespace();
    this.scanValue();
  }

  /** Lê um texto entre aspas. */
  private scanString(): void {
    const start = this.position;
    this.position += 1;
    while (this.current() !== '"') {
      const character = this.current();
      if (character === undefined) this.fail('Unterminated string starting at', start);
      if (character < ' ') this.fail('Invalid control character at');
      if (character === '\\') this.scanEscape(start);
      else this.position += 1;
    }
    this.position += 1;
  }

  /**
   * Lê uma sequência de escape.
   *
   * @param start - Posição da aspa que abriu o texto.
   */
  private scanEscape(start: number): void {
    const escape = this.characters[this.position + 1];
    if (escape === undefined) this.fail('Unterminated string starting at', start);
    if (escape === 'u') return this.scanUnicodeEscape();
    if (!ESCAPES.has(escape)) this.fail('Invalid \\escape');
    this.position += 2;
  }

  /** Lê um escape `\uXXXX`. */
  private scanUnicodeEscape(): void {
    const digits = this.characters.slice(this.position + 2, this.position + 6).join('');
    if (!/^[0-9a-fA-F]{4}$/.test(digits)) this.fail('Invalid \\uXXXX escape', this.position + 1);
    this.position += 6;
  }
}

/**
 * Descreve o erro de um JSON inválido com o texto do `json` do Python.
 *
 * O DRF expõe esse texto em `detail`, então ele faz parte do contrato.
 *
 * @param text - JSON que `JSON.parse` recusou.
 * @returns Motivo e posição do erro.
 */
export function describeJsonError(text: string): string {
  try {
    new FaultLocator(text).scan();
  } catch (error) {
    if (error instanceof JsonFault) return error.message;
    throw error;
  }
  return 'Expecting value: line 1 column 1 (char 0)';
}
