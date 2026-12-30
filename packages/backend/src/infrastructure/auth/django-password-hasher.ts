import { pbkdf2, randomInt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { PasswordHasher } from '../../application/ports/auth.js';

const ALGORITHM = 'pbkdf2_sha256';
/** Iterações usadas pelo Django 4.2. */
const ITERATIONS = 600_000;
const SALT_LENGTH = 22;
const KEY_LENGTH = 32;
const SALT_CHARACTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

const derive = promisify(pbkdf2);

/**
 * Sorteia um salt no formato do Django.
 *
 * @returns Salt alfanumérico.
 */
function createSalt(): string {
  return Array.from({ length: SALT_LENGTH }, () => SALT_CHARACTERS[randomInt(SALT_CHARACTERS.length)]).join('');
}

/** Hash no formato `pbkdf2_sha256$iterações$salt$base64` do Django. */
export class DjangoPasswordHasher implements PasswordHasher {
  /**
   * Gera o hash de uma senha.
   *
   * @param password - Senha em texto puro.
   * @returns Hash que o Django também valida.
   */
  async hash(password: string): Promise<string> {
    const salt = createSalt();
    const key = await derive(password, salt, ITERATIONS, KEY_LENGTH, 'sha256');
    return [ALGORITHM, ITERATIONS, salt, key.toString('base64')].join('$');
  }

  /**
   * Confere uma senha contra um hash gravado.
   *
   * @param password - Senha em texto puro.
   * @param hash - Hash da tabela `auth_user`.
   * @returns `false` também para hash de outro algoritmo ou senha inutilizável.
   */
  async verify(password: string, hash: string): Promise<boolean> {
    const [algorithm, iterations, salt, encoded] = hash.split('$');
    if (algorithm !== ALGORITHM || !iterations || !salt || !encoded) return false;
    const expected = Buffer.from(encoded, 'base64');
    const actual = await derive(password, salt, Number(iterations), KEY_LENGTH, 'sha256');
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }
}
