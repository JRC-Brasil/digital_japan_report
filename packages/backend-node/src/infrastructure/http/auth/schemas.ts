import { z } from 'zod';
import type { Registration } from '../../../application/services/auth-service.js';
import { charField, INVALID_EMAIL, rejectTaken, validateEmail } from '../drf/fields.js';

const USERNAME = /^[\p{L}\p{N}_.@+-]+$/u;

/** Corpo do login. */
export const loginSchema = z.object({ username: charField(), password: charField() });

/** Corpo do refresh e do logout. */
export const refreshSchema = z.object({ refresh: charField() });

/**
 * Valida os caracteres do nome de usuário.
 *
 * @param value - Nome recebido.
 * @returns Mensagem de erro, ou `null`.
 */
function validateUsername(value: string): string | null {
  if (USERNAME.test(value)) return null;
  return 'Informe um nome de usuário válido. Este valor pode conter apenas letras, números e os seguintes caracteres @/./+/-/_.';
}

/**
 * Cria o esquema de registro, que consulta se o nome já existe.
 *
 * @param isUsernameTaken - Consulta de nome em uso.
 * @returns Esquema do corpo de registro.
 */
export function createRegistrationSchema(
  isUsernameTaken: (username: string) => Promise<boolean>,
): z.ZodType<Registration> {
  const validateUnique = rejectTaken(isUsernameTaken, 'Um usuário com este nome de usuário já existe.');
  return z.object({
    username: charField({ maxLength: 150, before: [validateUsername], after: [validateUnique] }),
    email: charField({ maxLength: 254, allowBlank: true, invalidMessage: INVALID_EMAIL, after: [validateEmail] }).optional(),
    password: charField({ minLength: 8 }),
  }).transform(({ email = '', ...rest }) => ({ ...rest, email }));
}
