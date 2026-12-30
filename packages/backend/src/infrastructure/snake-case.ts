/**
 * Converte um nome de campo do código no nome usado pela API e pelo banco.
 *
 * @param name - Nome como `haveBackup`.
 * @returns Nome como `have_backup`.
 */
export function toSnakeCase(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}
