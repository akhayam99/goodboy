import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const LINT_HEAP_MB = 9216;
const PART = /^([1-9])\/([1-9])$/;

export const LINT_ROOT_GROUPS = [
  ['apps/desktop/src/features'],
  ['--ignore-pattern', 'apps/desktop/src/features/**', 'apps/desktop/src'],
  ['packages', 'website/src', 'apps/desktop/e2e'],
];

export const LINT_PARTS = 2;

export const lintGroupsOf = ({ part }) => {
  if (part === undefined) {
    return LINT_ROOT_GROUPS;
  }
  const [, index, count] = PART.exec(part) ?? [];
  if (Number(count) !== LINT_PARTS || Number(index) > LINT_PARTS) {
    throw new Error(`lint:ts --part takes 1/${LINT_PARTS} to ${LINT_PARTS}/${LINT_PARTS}`);
  }
  return index === '1' ? LINT_ROOT_GROUPS.slice(0, 1) : LINT_ROOT_GROUPS.slice(1);
};

export const lintRunsOf = ({ argv, groups = LINT_ROOT_GROUPS }) =>
  groups.map((roots) => [
    `--max-old-space-size=${LINT_HEAP_MB}`,
    'node_modules/eslint/bin/eslint.js',
    ...argv,
    ...roots,
  ]);

const partAndRestOf = ({ argv }) => {
  const at = argv.indexOf('--part');
  return at < 0
    ? { part: undefined, rest: argv }
    : { part: argv[at + 1] ?? '', rest: argv.toSpliced(at, 2) };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { part, rest } = partAndRestOf({ argv: process.argv.slice(2) });
  const failed = lintRunsOf({ argv: rest, groups: lintGroupsOf({ part }) }).filter(
    (args) => spawnSync(process.execPath, args, { stdio: 'inherit' }).status !== 0,
  );
  process.exit(failed.length > 0 ? 1 : 0);
}
