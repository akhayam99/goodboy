import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const FORMATTED = /\.(?:ts|tsx|js|jsx|mjs|json|md|yml|yaml)$/;
const LINTED = /^(?:apps\/desktop\/src|packages\/[^/]+\/src|website\/src)\/.*\.tsx?$/;
const TYPED = /^(?:apps|packages)\/.*\.(?:tsx?|json)$|^(?:tsconfig\.base\.json|pnpm-lock\.yaml)$/;
const DOCUMENTED = /\.md$|^docs\/|^website\/src\/pages\/features[/]/;
const RUST = /^apps\/desktop\/src-tauri[/]|^rust-toolchain\.toml$/;
const UNIT_TEST = /^(?:apps\/desktop|packages\/[^/]+)\/src\/.*\.test\.tsx?$/;
const GUARDS = 'apps/desktop/src/__tests__/regressions';
const DESKTOP = 'apps/desktop';
const TAURI = `${DESKTOP}/src-tauri`;
const LINT_HEAP = '--max-old-space-size=6144';

const node = ({ args }) => ({ cwd: '.', command: process.execPath, args });
const pnpm = ({ args, cwd = '.' }) => ({ cwd, command: 'pnpm', args });
const cargo = ({ args }) => ({ cwd: TAURI, command: 'cargo', args });

const packageOf = ({ path }) => /^(?:apps|packages)\/[^/]+(?=\/|$)/.exec(path)?.[0] ?? null;

const filterOf = ({ path, folder }) => {
  const inside = path.slice(folder.length + 1);
  return /\.test\.tsx?$/.test(inside) ? inside : inside.replace(/\.tsx?$/, '.');
};

export const testRunsOf = ({ paths, workers }) =>
  [...new Set(paths.map((path) => packageOf({ path })))]
    .filter((folder) => folder !== null)
    .map((folder) =>
      pnpm({
        cwd: folder,
        args: [
          ...['exec', 'vitest', 'run'],
          ...paths
            .filter((path) => packageOf({ path }) === folder)
            .map((path) => filterOf({ path, folder })),
          ...(folder === DESKTOP ? ['--project=!perf', '--project=!a11y'] : []),
          ...['--no-passWithNoTests', `--maxWorkers=${workers}`],
        ],
      }),
    );

export const testPlanOf = ({ plan, changed }) => {
  const valueOf = ({ name }) =>
    plan.find((line) => line.startsWith(`${name} `))?.slice(name.length + 1) ?? '';
  if (valueOf({ name: 'scope' }) === 'full') {
    const own = changed.filter((path) => UNIT_TEST.test(path) && !path.startsWith(`${GUARDS}/`));
    return { paths: [GUARDS, ...own], note: 'it reaches every test, CI runs them all' };
  }
  const paths = plan.flatMap((line) => {
    const [name, path = ''] = line.split(' ');
    const folder = name === 'desktop' ? DESKTOP : `packages/${name}`;
    return /\.test\.tsx?$/.test(path) ? [`${folder}/${path}`] : [];
  });
  const left = Number(valueOf({ name: 'left' }));
  return { paths, note: left > 0 ? `${left} farther tests run in CI` : '' };
};

const readPlan = ({ root, base, changed }) =>
  execFileSync(process.execPath, ['scripts/ci-changes.mjs', '--quick', base], {
    cwd: root,
    encoding: 'utf8',
    input: changed.join('\n'),
    maxBuffer: 64 * 1024 * 1024,
  }).split('\n');

const testsOf = ({ root, base, head, changed, paths, workers }) => {
  const plan =
    paths.length > 0
      ? { paths, note: '' }
      : testPlanOf({ plan: readPlan({ root, base, head, changed }), changed });
  return { runs: testRunsOf({ paths: plan.paths, workers }), note: plan.note };
};

const lintOf = ({ files }) => {
  const linted = files.filter((path) => LINTED.test(path));
  const args = [
    LINT_HEAP,
    'node_modules/eslint/bin/eslint.js',
    '--no-warn-ignored',
    '--pass-on-unpruned-suppressions',
    ...linted,
  ];
  return linted.length === 0 ? [] : [node({ args })];
};

const formatOf = ({ files }) => {
  const formatted = files.filter(
    (path) => FORMATTED.test(path) && !path.endsWith('pnpm-lock.yaml'),
  );
  return formatted.length === 0
    ? []
    : [pnpm({ args: ['exec', 'prettier', '--check', ...formatted] })];
};

const typesOf = ({ base }) => [
  pnpm({
    args: [
      ...['turbo', 'run', 'typecheck', `--filter=...[${base}]`],
      ...['--continue', '--output-logs=new-only'],
    ],
  }),
];

const when = ({ isNeeded, runs }) => (isNeeded ? runs : []);

const STEPS = {
  commits: ({ base, head }) =>
    when({
      isNeeded: base !== head,
      runs: [pnpm({ args: ['exec', 'commitlint', '--from', base, '--to', head] })],
    }),
  format: formatOf,
  rules: ({ base }) => [node({ args: ['scripts/check-rules.mjs', '--diff', base] })],
  baselines: ({ base }) => [
    node({ args: ['scripts/check-baselines.mjs', '--base', base] }),
    node({ args: ['scripts/check-names-lock.mjs', '--base', base] }),
  ],
  docs: ({ changed, isAsked }) =>
    when({
      isNeeded: isAsked || changed.some((path) => DOCUMENTED.test(path)),
      runs: [pnpm({ args: ['run', 'check:doc-refs'] })],
    }),
  lint: lintOf,
  types: ({ base, changed, isAsked }) =>
    when({
      isNeeded: isAsked || changed.some((path) => TYPED.test(path)),
      runs: isAsked ? [pnpm({ args: ['run', 'typecheck'] })] : typesOf({ base }),
    }),
  tests: testsOf,
  rust: ({ changed, isAsked }) =>
    when({
      isNeeded: isAsked || changed.some((path) => RUST.test(path)),
      runs: [cargo({ args: ['fmt', '--check'] }), cargo({ args: ['check', '--locked'] })],
    }),
};

export const STEP_NAMES = Object.keys(STEPS);
export const LONG_STEPS = ['lint', 'types', 'tests', 'rust'];

export const checkSteps = ({ names, root, files, changed, ...rest }) => {
  const present = files.filter((path) => existsSync(join(root, path)));
  const isAsked = names.length > 0;
  return STEP_NAMES.filter((name) => !isAsked || names.includes(name)).map((name) => {
    const built = STEPS[name]({ root, files: present, changed, isAsked, ...rest });
    return Array.isArray(built) ? { name, runs: built, note: '' } : { name, ...built };
  });
};
