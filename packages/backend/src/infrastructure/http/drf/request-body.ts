import type { Request } from 'express';
import { parseError, unsupportedMediaType } from './errors.js';
import { matchesMediaType, parseMediaType } from './media-type.js';
import { describeJsonError } from './python-json.js';

const JSON_TYPE = parseMediaType('application/json');
const FORM_TYPES = ['application/x-www-form-urlencoded', 'multipart/form-data'].map(parseMediaType);

/**
 * Decodifica o corpo em UTF-8.
 *
 * @param body - Bytes recebidos.
 * @returns Texto do corpo.
 * @throws HttpError 400 quando os bytes não são UTF-8.
 */
function decodeText(body: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(body);
  } catch {
    throw parseError("JSON parse error - 'utf-8' codec can't decode bytes");
  }
}

/**
 * Interpreta um corpo JSON.
 *
 * @param body - Bytes recebidos.
 * @returns Valor JSON.
 * @throws HttpError 400 com o texto de erro do Python.
 */
function parseJson(body: Buffer): unknown {
  const text = decodeText(body);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw parseError(`JSON parse error - ${describeJsonError(text)}`);
  }
}

/**
 * Interpreta um formulário. Em campo repetido vale o último valor, como no Django.
 *
 * @param body - Bytes recebidos.
 * @param contentType - Header Content-Type completo, com o `boundary`.
 * @returns Campos do formulário.
 * @throws HttpError 400 quando o formulário é inválido.
 */
async function parseForm(body: Buffer, contentType: string): Promise<Record<string, unknown>> {
  const content = new Response(new Uint8Array(body), { headers: { 'Content-Type': contentType } });
  try {
    return Object.fromEntries((await content.formData()).entries());
  } catch {
    throw parseError('Multipart form parse error - formulário inválido');
  }
}

/**
 * Interpreta o corpo conforme o Content-Type, como os parsers do DRF.
 *
 * @param request - Requisição com o corpo cru lido por `express.raw`.
 * @returns Valor recebido, ou objeto vazio quando não há corpo.
 * @throws HttpError 400 para corpo inválido e 415 para tipo não aceito.
 */
export async function parseRequestBody(request: Request): Promise<unknown> {
  const body: unknown = request.body;
  if (!Buffer.isBuffer(body) || body.length === 0) return {};
  const contentType = request.headers['content-type'] ?? '';
  const mediaType = parseMediaType(contentType);
  if (matchesMediaType(JSON_TYPE, mediaType)) return parseJson(body);
  if (FORM_TYPES.some((type) => matchesMediaType(type, mediaType))) return parseForm(body, contentType);
  throw unsupportedMediaType(contentType);
}
