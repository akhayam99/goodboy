import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { BalancedSequencer } from './src/test/BalancedSequencer.mjs';
import { xtermFrozenPrototype } from './vite/xtermFrozenPrototype.ts';

const A11Y_TESTS = 'src/__tests__/a11y/**';
const PERF_TESTS = '**/*.perf.test.{ts,tsx}';
const BROWSER_TESTS = 'e2e/**';
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig({
  plugins: [react(), xtermFrozenPrototype()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  resolve: {
    alias: [{ find: /^@xterm\/([\w-]+)$/, replacement: '@xterm/$1/lib/$1.mjs' }],
  },
  test: {
    maxWorkers: process.env.CI === undefined ? 2 : undefined,
    environment: 'happy-dom',
    server: { deps: { inline: [/@xterm\//] } },
    passWithNoTests: true,
    silent: 'passed-only',
    testTimeout: 15000,
    hookTimeout: 15000,
    setupFiles: [
      'src/test/freezePrototype.ts',
      'src/test/failOnConsole.ts',
      'src/test/failOnUnexpectedCalls.ts',
      'src/test/dbBootDouble.ts',
      'src/test/wideWindow.ts',
      'src/test/resetTerminalInstances.ts',
      'src/test/waitAfterLateCode.ts',
      'src/test/settleLateImports.ts',
    ],
    globalSetup: [
      'src/test/refuseBaselineUpdateInCi.ts',
      'src/test/consoleBaselineReport.ts',
      '../../packages/db/src/test-helpers/testRunFolder.ts',
    ],
    css: { include: [/\.css\?raw$/] },
    sequence: { sequencer: BalancedSequencer },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          exclude: ['**/node_modules/**', A11Y_TESTS, PERF_TESTS, BROWSER_TESTS],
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
