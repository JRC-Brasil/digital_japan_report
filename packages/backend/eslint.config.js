import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const infrastructureLibraries = ['express', '@prisma/client', 'jose', 'pino', 'dotenv'];

/**
 * Monta a regra que impede uma camada de importar o que a arquitetura proíbe.
 *
 * @param {string[]} paths - Pacotes npm proibidos na camada.
 * @param {string[]} group - Padrões de caminho proibidos na camada.
 * @returns {object} Regras ESLint da camada.
 */
function forbidImports(paths, group) {
  return {
    'no-restricted-imports': ['error', {
      paths: paths.map((name) => ({ name, message: 'Dependência proibida nesta camada (Q6/D3).' })),
      patterns: [{ group, message: 'Camada interna não importa camada externa (Q6/D3).' }],
    }],
  };
}

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/domain/**/*.ts'],
    rules: forbidImports(
      [...infrastructureLibraries, 'zod'],
      ['**/application/**', '**/infrastructure/**'],
    ),
  },
  {
    files: ['src/application/**/*.ts'],
    rules: forbidImports(infrastructureLibraries, ['**/infrastructure/**']),
  },
);
