import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkSteps } from './lib/check/checkSteps.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = 'apps/desktop/src/shared/utils/clip.ts';
const TEST_SETUP = 'apps/desktop/src/test/wideWindow.ts';
const RUST = 'apps/desktop/src-tauri/src/lib.rs';
const DOC_BUDGET = 'apps/desktop/src/__tests__/regressions/doc-budget.baseline.json';
let root = '';

const write = ({ path, text }) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};

before(() => {
  root = mkdtempSync(join(tmpdir(), 'goodboy-quick-'));
  execFileSync('git', ['init', '-q'], { cwd: root });
  for (const path of [SOURCE, TEST_SETUP, RUST, 'docs/a.md']) {
    write({ path, text: '' });
  }
  write({
    path: 'scripts/ci-changes.mjs',
    text: "process.stdout.write('scope full\\nleft 0\\n');\n",
  });
  for (const path of ['apps/desktop', 'packages/core', 'packages/ui', 'packages/types']) {
    write({
      path: `${path}/package.json`,
      text: readFileSync(join(ROOT, path, 'package.json'), 'utf8'),
    });
  }
});

after(() => rmSync(root, { recursive: true, force: true }));

const linesOf = ({ changed, isWhole = true }) =>
  checkSteps({
    ...{ names: [], root, base: 'fork', tip: 'tip', head: 'head', workers: '2' },
    ...{ changed, files: changed, paths: [], isWhole },
  }).flatMap(({ name, runs }) =>
    runs.map(({ cwd, command, args }) => {
      const program = command === process.execPath ? 'node' : command;
      return `${name}: ${cwd} ${[program, ...args].join(' ')}`;
    }),
  );

const has = ({ lines, pattern }) => lines.some((line) => pattern.test(line));

describe('every check the quick gate ran before it called check', () => {
  const changed = [SOURCE, TEST_SETUP, RUST, 'docs/a.md'];

  for (const [what, pattern] of [
    ['commit messages since the base', /^commits: .*commitlint --from fork --to head$/],
    ['rules on the diff', /^rules: .*check-rules\.mjs --diff fork$/],
    ['baselines against the tip of the base, like CI', /check-baselines\.mjs --base tip$/],
    ['the names lock', /check-names-lock\.mjs --base fork$/],
    ['prettier on the changed files', /^format: .*prettier --check .*clip\.ts.*a\.md/],
    ['types of the packages a change reaches', /^types: .*typecheck --filter=\.\.\.\[fork\]/],
    ['the typed lint of the changed files', /^lint: .*eslint\.js .*clip\.ts/],
    ['doc refs', /^docs: .*check:doc-refs$/],
    ['every core test', /^tests: packages\/core pnpm exec vitest run --project unit --no-passWith/],
    ['every ui test', /^tests: packages\/ui pnpm exec vitest run --no-passWithNoTests/],
    [
      'every desktop unit test',
      /^tests: apps\/desktop pnpm exec vitest run --project unit --no-pa/,
    ],
    ['cargo fmt', /^rust: .*cargo fmt --check$/],
    ['cargo check', /^rust: .*cargo check --locked$/],
  ]) {
    it(what, () => {
      const lines = linesOf({ changed });
      assert.ok(has({ lines, pattern }), lines.join('\n'));
    });
  }

  it('runs only the guards and the changed tests without --whole', () => {
    const tests = linesOf({ changed, isWhole: false }).filter((line) => line.startsWith('tests: '));
    assert.equal(tests.length, 1);
    assert.match(tests[0], /vitest run src\/__tests__\/regressions /);
  });

  it('lints the whole tree when the lint config or the lockfile changed', () => {
    for (const path of ['eslint.config.mjs', 'pnpm-lock.yaml']) {
      const lines = linesOf({ changed: [SOURCE, path] });
      assert.ok(has({ lines, pattern: /^lint: \. pnpm run lint:ts$/ }), path);
    }
  });

  it('fails on a suppression left behind, unless the suppressions file changed', () => {
    const pattern = /--pass-on-unpruned-suppressions/;
    assert.equal(has({ lines: linesOf({ changed: [SOURCE] }), pattern }), false);
    const withFile = linesOf({ changed: [SOURCE, 'eslint-suppressions.json'] });
    assert.equal(has({ lines: withFile, pattern }), true);
  });

  it('checks the types for a change that turbo counts and that is not a source file', () => {
    for (const path of [
      ...['apps/desktop/src/styles.css', 'tsconfig.base.json', 'turbo.json', 'pnpm-lock.yaml'],
      '.github/workflows/ci.yml',
    ]) {
      assert.ok(has({ lines: linesOf({ changed: [path] }), pattern: /^types: / }), path);
    }
  });

  it('checks the docs when only the doc budget changed', () => {
    assert.ok(has({ lines: linesOf({ changed: [DOC_BUDGET] }), pattern: /^docs: / }));
  });
});
