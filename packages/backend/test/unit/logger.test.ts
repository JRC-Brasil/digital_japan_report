import { describe, expect, it } from 'vitest';
import { createLogger } from '../../src/infrastructure/logging/logger.js';

/** Garante que credenciais e tokens JWT não chegam ao log. */
describe('createLogger', () => {
  /** Cobre a raiz e os dois níveis abaixo dela. */
  it('oculta chaves sensíveis em qualquer nível coberto', () => {
    const lines: string[] = [];
    const logger = createLogger('info', { write: (line: string) => { lines.push(line); } });
    logger.info({
      password: 'vazou',
      body: { refresh: 'vazou', access: 'vazou', token: 'vazou' },
      req: { headers: { authorization: 'vazou' } },
      username: 'admin',
    });
    expect(lines.join('')).not.toContain('vazou');
    expect(lines.join('')).toContain('admin');
  });
});
