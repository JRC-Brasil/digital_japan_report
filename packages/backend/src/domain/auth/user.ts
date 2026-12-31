/** Usuário do sistema, gravado na tabela `auth_user` criada pelo Django. */
export interface User {
  readonly id: number;
  readonly username: string;
  readonly email: string;
  readonly passwordHash: string;
  readonly isActive: boolean;
  readonly isStaff: boolean;
}

/** Dados de um usuário comum ainda não gravado. */
export interface NewUser {
  readonly username: string;
  readonly email: string;
  readonly passwordHash: string;
}

/**
 * Normaliza o nome de usuário como o Django: forma Unicode NFKC.
 *
 * @param username - Nome informado.
 * @returns Nome normalizado.
 */
export function normalizeUsername(username: string): string {
  return username.normalize('NFKC');
}

/**
 * Normaliza o e-mail como o Django: só o domínio vai para minúsculas.
 *
 * @param email - E-mail informado.
 * @returns E-mail normalizado.
 */
export function normalizeEmail(email: string): string {
  const separator = email.lastIndexOf('@');
  if (separator < 0) return email;
  return email.slice(0, separator) + email.slice(separator).toLowerCase();
}
