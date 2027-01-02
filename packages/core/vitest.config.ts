import { defineConfig } from 'vitest/config';

const PERF_TESTS = '**/*.perf.test.ts';

export default defineConfig({
  test: {
    maxWorkers: process.env.CI === undefined ? 2 : undefined,
    passWithNoTests: true,
    globalSetup: ['../db/src/test-helpers/testRunFolder.ts'],
    setupFiles: ['src/test/freezePrototype.ts', 'src/test/failOnConsole.ts'],
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          exclude: ['**/node_modules/**', PERF_TESTS],
        },
      },
      {
        extends: true,
        test: {
          name: 'perf',
          include: [PERF_TESTS],
          exclude: ['**/node_modules/**'],
        },
      },
    ],
  },
});
