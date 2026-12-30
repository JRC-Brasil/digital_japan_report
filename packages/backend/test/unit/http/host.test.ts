import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { createHostCheck } from '../../../src/infrastructure/http/middleware/host.js';

/**
 * Passa um Host pelo middleware.
 *
 * @param host - Header Host.
 * @param allowed - Padrões de `ALLOWED_HOSTS`.
 * @param debug - Modo de desenvolvimento.
 * @returns `true` quando a requisição segue adiante.
 */
function isAccepted(host: string, allowed: string[], debug = false): boolean {
  const next = vi.fn();
  try {
    createHostCheck(allowed, debug)({ headers: { host } } as Request, {} as Response, next);
  } catch {
    return false;
  }
  return next.mock.calls.length === 1;
}

/** Regras de `ALLOWED_HOSTS` do Django. */
describe('createHostCheck', () => {
  /** Cobre nome exato, subdomínio, curinga e IPv6. */
  it.each([
    ['djr.jrc.test', ['djr.jrc.test'], true],
    ['outro.test', ['djr.jrc.test'], false],
    ['api.jrc.test:443', ['.jrc.test'], true],
    ['jrc.test', ['.jrc.test'], true],
    ['invasorjrc.test', ['.jrc.test'], false],
    ['qualquer.test', ['*'], true],
    ['[::1]:8000', ['[::1]'], true],
    ['a/b', ['*'], false],
    ['localhost', [], false],
  ])('Host %s com %j: %s', (host, allowed, expected) => {
    expect(isAccepted(host, allowed)).toBe(expected);
  });

  /** Lista vazia só libera a máquina local em desenvolvimento. */
  it('aceita localhost com lista vazia em desenvolvimento', () => {
    expect(isAccepted('app.localhost:8000', [], true)).toBe(true);
    expect(isAccepted('jrc.test', [], true)).toBe(false);
  });
});
