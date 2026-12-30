import type { BooleanField, TextField } from './entity.js';

/** Booleano marcado por padrão. */
export const YES: BooleanField = { type: 'boolean', default: true };
/** Booleano desmarcado por padrão. */
export const NO: BooleanField = { type: 'boolean', default: false };

/**
 * Descreve um texto obrigatório.
 *
 * @param maxLength - Quantidade máxima de caracteres.
 * @returns Campo de texto.
 */
export function text(maxLength: number): TextField {
  return { type: 'text', maxLength };
}

/**
 * Descreve um texto que pode faltar ou ficar vazio.
 *
 * @param maxLength - Quantidade máxima de caracteres.
 * @returns Campo de texto.
 */
export function optionalText(maxLength: number): TextField {
  return { type: 'text', maxLength, default: '' };
}
