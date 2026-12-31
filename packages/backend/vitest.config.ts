import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', include: ['test/unit/**/*.test.ts'] } },
      {
        test: {
          name: 'integration',
          include: ['test/integration/**/*.test.ts'],
          globalSetup: ['test/helpers/test-database.ts'],
          fileParallelism: false,
          // A preparação calcula hashes de senha de propósito lentos e passa de 10 s com a máquina ocupada.
          hookTimeout: 60_000,
        },
      },
    ],
  },
});
