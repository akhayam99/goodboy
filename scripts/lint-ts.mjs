import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const LINT_HEAP_MB = 9216;

export const LINT_ROOT_GROUPS = [
  ['apps/desktop/src/features'],
  ['--ignore-pattern', 'apps/desktop/src/features/**', 'apps/desktop/src'],
  ['packages', 'website/src', 'apps/desktop/e2e'],
];

export const lintRunsOf = ({ argv }) =>
  LINT_ROOT_GROUPS.map((roots) => [
    `--max-old-space-size=${LINT_HEAP_MB}`,
    'node_modules/eslint/bin/eslint.js',
    ...argv,
    ...roots,
  ]);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const failed = lintRunsOf({ argv: process.argv.slice(2) }).filter(
    (args) => spawnSync(process.execPath, args, { stdio: 'inherit' }).status !== 0,
  );
  process.exit(failed.length > 0 ? 1 : 0);
}
