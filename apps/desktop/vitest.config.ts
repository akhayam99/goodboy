import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { BalancedSequencer } from './src/test/BalancedSequencer.mjs';

const A11Y_TESTS = 'src/__tests__/a11y/**';
const PERF_TESTS = '**/*.perf.test.{ts,tsx}';
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  test: {
    maxWorkers: process.env.CI === undefined ? 2 : undefined,
    environment: 'happy-dom',
    passWithNoTests: true,
    silent: 'passed-only',
    testTimeout: 15000,
    hookTimeout: 15000,
    setupFiles: [
      'src/test/failOnConsole.ts',
      'src/test/failOnUnexpectedCalls.ts',
      'src/test/dbBootDouble.ts',
      'src/test/wideWindow.ts',
      'src/test/resetTerminalInstances.ts',
    ],
    globalSetup: ['src/test/refuseBaselineUpdateInCi.ts', 'src/test/consoleBaselineReport.ts'],
    css: { include: [/\.css\?raw$/] },
    sequence: { sequencer: BalancedSequencer },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          exclude: ['**/node_modules/**', A11Y_TESTS, PERF_TESTS],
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
      {
        extends: true,
        test: {
          name: 'a11y',
          include: [`${A11Y_TESTS}/*.test.{ts,tsx}`],
          exclude: ['**/node_modules/**'],
        },
      },
    ],
  },
});
