/** Credencial ausente, inválida ou recusada (HTTP 401). */
export class AuthenticationError extends Error {
  /**
   * @param message - Texto exposto em `detail`.
   * @param extra - Campos adicionais do corpo, como `code` e `messages`.
   */
  constructor(message: string, readonly extra: Readonly<Record<string, unknown>> = {}) {
    super(message);
    this.name = 'AuthenticationError';
  }
}

/** Token JWT recusado, com o motivo nas palavras do simplejwt. */
export class TokenError extends Error {
  /**
   * @param message - Motivo da recusa.
   */
  constructor(message: string) {
    super(message);
    this.name = 'TokenError';
  }
}

/** Registro inexistente (HTTP 404). */
export class NotFoundError extends Error {
  /**
   * @param message - Texto exposto em `detail`.
   */
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}
