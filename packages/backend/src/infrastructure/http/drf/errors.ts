import { AuthenticationError } from '../../../application/errors.js';

/** Mensagens de validação por campo, no envelope do DRF. */
export type FieldErrors = Readonly<Record<string, unknown>>;

/** Erro com status e corpo prontos para a resposta HTTP. */
export class HttpError extends Error {
  /**
   * @param status - Status HTTP.
   * @param body - Corpo JSON da resposta.
   */
  constructor(readonly status: number, readonly body: Readonly<Record<string, unknown>>) {
    super(`HTTP ${status}`);
    this.name = 'HttpError';
  }
}

/**
 * Cria um erro com o texto em `detail`.
 *
 * @param status - Status HTTP.
 * @param detail - Texto exposto ao cliente.
 * @returns Erro HTTP.
 */
function detailError(status: number, detail: string): HttpError {
  return new HttpError(status, { detail });
}

/**
 * Corpo da requisição que não pôde ser interpretado.
 *
 * @param reason - Motivo, já no formato do DRF.
 * @returns Erro 400.
 */
export function parseError(reason: string): HttpError {
  return detailError(400, reason);
}

/**
 * Campos inválidos.
 *
 * @param errors - Mensagens por campo.
 * @returns Erro 400.
 */
export function validationError(errors: FieldErrors): HttpError {
  return new HttpError(400, errors);
}

/**
 * Requisição sem credencial.
 *
 * @returns Erro de autenticação, respondido com 401.
 */
export function notAuthenticated(): AuthenticationError {
  return new AuthenticationError('As credenciais de autenticação não foram fornecidas.');
}

/**
 * Usuário sem a permissão exigida.
 *
 * @returns Erro 403.
 */
export function permissionDenied(): HttpError {
  return detailError(403, 'Você não tem permissão para executar essa ação.');
}

/**
 * Rota, registro ou formato inexistente.
 *
 * @returns Erro 404.
 */
export function notFound(): HttpError {
  return detailError(404, 'Não encontrado.');
}

/**
 * Método não aceito pela rota.
 *
 * @param method - Verbo recebido.
 * @returns Erro 405.
 */
export function methodNotAllowed(method: string): HttpError {
  return detailError(405, `Método "${method}" não é permitido.`);
}

/**
 * Header Accept que nenhum formato atende.
 *
 * @returns Erro 406.
 */
export function notAcceptable(): HttpError {
  return detailError(406, 'Não foi possível satisfazer a requisição do cabeçalho Accept.');
}

/**
 * Tipo de conteúdo não aceito. O espaço duplo existe na tradução do DRF.
 *
 * @param mediaType - Valor de Content-Type.
 * @returns Erro 415.
 */
export function unsupportedMediaType(mediaType: string): HttpError {
  return detailError(415, `Tipo de mídia  "${mediaType}" no pedido não é suportado.`);
}
