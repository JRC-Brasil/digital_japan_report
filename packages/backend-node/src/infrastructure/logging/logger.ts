import { pino, type DestinationStream, type Logger } from 'pino';

const SENSITIVE_KEYS = ['authorization', 'password', 'refresh', 'access', 'token'];

/**
 * Cria o logger Pino, que oculta credenciais e tokens JWT.
 *
 * A ocultação cobre as chaves sensíveis na raiz e até dois níveis abaixo,
 * o que inclui `req.headers.authorization`.
 *
 * @param level - Nível mínimo de log.
 * @param destination - Destino alternativo, usado nos testes.
 * @returns Logger configurado.
 */
export function createLogger(level: string, destination?: DestinationStream): Logger {
  const paths = SENSITIVE_KEYS.flatMap((key) => [key, `*.${key}`, `*.*.${key}`]);
  return pino({ level, redact: { paths, censor: '[oculto]' } }, destination);
}
