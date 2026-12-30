import { isIP } from 'node:net';
import { domainToASCII } from 'node:url';
import { z } from 'zod';

/** Verificação extra de um campo: devolve a mensagem de erro, ou `null`. */
export type Validator = (value: string) => string | null | Promise<string | null>;

/** Regras de um campo de texto. */
export interface CharFieldOptions {
  /** Aceita texto vazio. */
  readonly allowBlank?: boolean;
  readonly maxLength?: number;
  readonly minLength?: number;
  /** Mensagem para valor que não é texto nem número. */
  readonly invalidMessage?: string;
  /** Verificações executadas antes das de tamanho. */
  readonly before?: readonly Validator[];
  /** Verificações executadas depois das de tamanho. */
  readonly after?: readonly Validator[];
}

/** Mensagem do DRF para e-mail inválido. */
export const INVALID_EMAIL = 'Insira um endereço de email válido.';

/** Caractere nulo ou metade de par Unicode, que o PostgreSQL não grava. */
const UNSTORABLE = /[\0\p{Surrogate}]/u;
const EMAIL_USER = /^(?:[-!#$%&'*+/=?^_`{}|~0-9A-Z]+(?:\.[-!#$%&'*+/=?^_`{}|~0-9A-Z]+)*|"(?:[\x01-\x08\x0b\x0c\x0e-\x1f!#-[\]-\x7f]|\\[\x01-\x09\x0b\x0c\x0e-\x7f])*")$/i; // eslint-disable-line no-control-regex
const EMAIL_DOMAIN = /^(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+[A-Z0-9-]{2,63}(?<!-)$/i;
const EMAIL_LITERAL = /^\[([A-F0-9:.]+)\]$/i;

/**
 * Conta caracteres como o Python, em code points.
 *
 * @param value - Texto.
 * @returns Quantidade de caracteres.
 */
function countCharacters(value: string): number {
  return Array.from(value).length;
}

/**
 * Limita o tamanho máximo.
 *
 * @param limit - Quantidade máxima de caracteres.
 * @returns Verificação do campo.
 */
function maxLength(limit = Infinity): Validator {
  return (value) => countCharacters(value) > limit
    ? `Certifique-se de que este campo não tenha mais de ${limit} caracteres.`
    : null;
}

/**
 * Exige um tamanho mínimo.
 *
 * @param limit - Quantidade mínima de caracteres.
 * @returns Verificação do campo.
 */
function minLength(limit = 0): Validator {
  return (value) => countCharacters(value) < limit
    ? `Certifique-se de que este campo tenha mais de ${limit} caracteres.`
    : null;
}

/**
 * Recusa o caractere nulo, que o PostgreSQL não grava.
 *
 * @param value - Texto recebido.
 * @returns Mensagem de erro, ou `null`.
 */
function rejectNullCharacter(value: string): string | null {
  return value.includes('\0') ? 'Caracteres nulos não são permitidos.' : null;
}

/**
 * Recusa metade de um par substituto Unicode.
 *
 * @param value - Texto recebido.
 * @returns Mensagem de erro, ou `null`.
 */
function rejectSurrogate(value: string): string | null {
  const found = Array.from(value).map((character) => character.codePointAt(0) ?? 0)
    .find((code) => code >= 0xd800 && code <= 0xdfff);
  return found === undefined ? null : `Surrogate characters are not allowed: U+${found.toString(16).toUpperCase()}.`;
}

/**
 * Recusa valor já usado por outro registro.
 *
 * Texto que o PostgreSQL não grava não é consultado: outra regra o recusa.
 *
 * @param isTaken - Consulta se o valor está em uso.
 * @param message - Mensagem de erro.
 * @returns Verificação do campo.
 */
export function rejectTaken(isTaken: (value: string) => Promise<boolean>, message: string): Validator {
  return async (value) => !UNSTORABLE.test(value) && await isTaken(value) ? message : null;
}

/**
 * Valida um e-mail com as regras do Django.
 *
 * @param value - E-mail recebido.
 * @returns Mensagem de erro, ou `null`.
 */
export function validateEmail(value: string): string | null {
  const separator = value.lastIndexOf('@');
  const user = value.slice(0, separator);
  const domain = value.slice(separator + 1);
  const literal = EMAIL_LITERAL.exec(domain)?.[1];
  const isDomainValid = domain === 'localhost'
    || EMAIL_DOMAIN.test(domain)
    || (literal !== undefined && isIP(literal) !== 0)
    || EMAIL_DOMAIN.test(domainToASCII(domain));
  const isValid = separator > 0 && value.length <= 320 && EMAIL_USER.test(user) && isDomainValid;
  return isValid ? null : INVALID_EMAIL;
}

/**
 * Converte o valor recebido em texto, com as recusas do `CharField`.
 *
 * @param value - Valor do corpo; `undefined` quando o campo falta.
 * @param options - Regras do campo.
 * @returns Texto sem espaços nas pontas, ou a mensagem de erro.
 */
function coerceText(value: unknown, options: CharFieldOptions): { text: string } | { error: string } {
  const { allowBlank = false, invalidMessage = 'Not a valid string.' } = options;
  if (value === undefined) return { error: 'Este campo é obrigatório.' };
  if (value === null) return { error: 'Este campo não pode ser nulo.' };
  if (typeof value !== 'string' && typeof value !== 'number') return { error: invalidMessage };
  const text = String(value).trim();
  return text === '' && !allowBlank ? { error: 'Este campo não pode ser em branco.' } : { text };
}

/**
 * Campo de texto com a semântica do `CharField` do DRF.
 *
 * Falta, nulo, tipo errado e vazio interrompem a validação; as demais
 * verificações rodam todas e somam mensagens. Use com `parseFields`.
 *
 * @param options - Regras do campo.
 * @returns Esquema Zod do campo.
 */
export function charField(options: CharFieldOptions = {}): z.ZodType<string> {
  const { before = [], after = [] } = options;
  const validators = [
    ...before, maxLength(options.maxLength), minLength(options.minLength), ...after, rejectNullCharacter, rejectSurrogate,
  ];
  return z.transform(async (value: unknown, context) => {
    const coerced = coerceText(value, options);
    if ('error' in coerced) {
      context.issues.push({ code: 'custom', message: coerced.error, input: value });
      return z.NEVER;
    }
    if (coerced.text === '') return '';
    const messages = await Promise.all(validators.map((validate) => validate(coerced.text)));
    for (const message of messages) {
      if (message !== null) context.issues.push({ code: 'custom', message, input: value });
    }
    return coerced.text;
  }) as unknown as z.ZodType<string>;
}
