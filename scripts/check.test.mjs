import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { readArgs, reportLines } from './check.mjs';
import { checkSteps, testPlanOf, testRunsOf } from './lib/check/checkSteps.mjs';
import { contentKeyOf } from './lib/check/contentKeyOf.mjs';
import { indexWithNewFiles } from './lib/check/indexWithNewFiles.mjs';
import { redNamesOf } from './lib/check/redNamesOf.mjs';
import { redTestsOf } from './lib/check/redTestsOf.mjs';
import { runStep } from './lib/check/runStep.mjs';
import { testCountsOf } from './lib/check/testCountsOf.mjs';
import { verdictStore } from './lib/check/verdictStore.mjs';

const CLIP = 'apps/desktop/src/shared/utils/clip.ts';
let root = '';

const write = ({ path, text }) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });

before(() => {
  root = mkdtempSync(join(tmpdir(), 'goodboy-check-'));
  git('init', '-q', '-b', 'main');
  write({ path: CLIP, text: 'export const clip = 1;\n' });
  write({ path: '.gitignore', text: 'ignored.log\n' });
  git('add', '-A');
  git(
    ...['-c', 'user.name=t', '-c', 'user.email=t@example.invalid'],
    ...['-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'start'],
  );
});

after(() => rmSync(root, { recursive: true, force: true }));

describe('readArgs', () => {
  const read = ({ args, from = root }) => readArgs({ args, root, from, env: {} });

  it('takes no argument as every step', () => {
    assert.deepEqual(read({ args: [] }), {
      names: [],
      paths: [],
      base: 'origin/main',
      isFresh: false,
      isWhole: false,
    });
  });

  it('runs the tests of a path, written from the root, the desktop app or the folder', () => {
    const fromDesktop = join(root, 'apps', 'desktop');
    for (const asked of [
      { args: [CLIP] },
      { args: ['src/shared/utils/clip.ts'] },
      { args: ['src/shared/utils/clip.ts'], from: fromDesktop },
    ]) {
      const { names, paths } = read(asked);
      assert.deepEqual({ names, paths }, { names: ['tests'], paths: [CLIP] });
    }
  });

  it('keeps the steps asked beside a path', () => {
    assert.deepEqual(read({ args: ['lint', CLIP, '--fresh'] }).names, ['lint']);
  });

  it('fails on a path or an option that does not exist', () => {
    assert.throws(() => read({ args: ['src/nope'] }), /no file or folder "src\/nope"/);
    assert.throws(() => read({ args: ['--fix'] }), /--fix is not an option/);
  });
});

describe('the tests of a change', () => {
  it('maps the plan to paths and says how many are left to CI', () => {
    const plan = [
      'scope related',
      'left 7',
      'check doc-refs',
      'desktop src/a.test.ts',
      'core src/b.test.ts',
    ];
    assert.deepEqual(testPlanOf({ plan, changed: [] }), {
      paths: ['apps/desktop/src/a.test.ts', 'packages/core/src/b.test.ts'],
      note: '7 farther tests run in CI',
    });
  });

  it('keeps a test whose path holds a space', () => {
    const { paths } = testPlanOf({ plan: ['core src/two words.test.ts'], changed: [] });
    assert.deepEqual(paths, ['packages/core/src/two words.test.ts']);
  });

  it('runs the guards and the changed tests when the change reaches every test', () => {
    const changed = ['apps/desktop/src/test/a.ts', 'packages/core/src/b.test.ts'];
    const { paths, note } = testPlanOf({ plan: ['scope full'], changed });
    assert.deepEqual(paths, [
      'apps/desktop/src/__tests__/regressions',
      'packages/core/src/b.test.ts',
    ]);
    assert.match(note, /CI runs them all/);
  });

  it('groups the paths by package and turns a source file into its tests', () => {
    const runs = testRunsOf({ paths: [CLIP, 'packages/core/src/slug'], workers: '2' });
    assert.deepEqual(
      runs.map(({ cwd, args }) => [cwd, args[3]]),
      [
        ['apps/desktop', 'src/shared/utils/clip.'],
        ['packages/core', 'src/slug'],
      ],
    );
  });
});

describe('checkSteps', () => {
  const stepsOf = ({ changed, names = [] }) =>
    checkSteps({
      ...{ names, root, base: 'a', head: 'a', changed, files: changed, paths: [CLIP] },
      workers: '2',
    })
      .filter(({ runs }) => runs.length > 0)
      .map(({ name }) => name);

  it('leaves out what the change does not need', () => {
    assert.deepEqual(stepsOf({ changed: [CLIP] }), [
      ...['format', 'rules', 'baselines', 'lint', 'types', 'tests'],
    ]);
  });

  it('refuses a path that has no vitest tests, never a green for nothing', () => {
    assert.throws(
      () =>
        checkSteps({
          ...{ names: ['tests'], root: '.', base: 'a', head: 'a', changed: [], files: [] },
          ...{ paths: ['scripts/gate.test.mjs'], workers: '2' },
        }),
      /no vitest tests under scripts\/gate\.test\.mjs/,
    );
  });

  it('runs a step that is asked by name even with no change', () => {
    assert.deepEqual(stepsOf({ changed: [], names: ['types'] }), ['types']);
  });
});

describe('red names', () => {
  const namesOf = ({ step, text }) =>
    redNamesOf({ step, text, root: '/r', packageDirs: { '@goodboy/desktop': 'apps/desktop' } });

  it('reads the file, line and message of a type error behind the turbo prefix', () => {
    const text =
      "@goodboy/desktop:typecheck: src/a.ts(3,7): error TS2322: Type 'string' is not assignable\n";
    assert.deepEqual(namesOf({ step: 'types', text }), [
      "apps/desktop/src/a.ts:3 TS2322: Type 'string' is not assignable",
    ]);
  });

  it('reads lint errors under their file and leaves warnings', () => {
    const text =
      '/r/apps/a.ts\n  4:2  error    No floating promise  no-float\n  5:1  warning  x  y\n';
    assert.deepEqual(namesOf({ step: 'lint', text }), [
      'apps/a.ts:4 No floating promise  no-float',
    ]);
  });

  it('reads the files of prettier, the dashes of our checks and the problems of a commit', () => {
    const format = '[warn] docs/a.md\n[warn] Code style issues found in the above file.\n';
    assert.deepEqual(namesOf({ step: 'format', text: format }), ['docs/a.md']);
    assert.deepEqual(namesOf({ step: 'rules', text: 'rules failed: 1\n  - comment a.ts: 1\n' }), [
      'comment a.ts: 1',
    ]);
    const docs = 'Docs name what does not exist:\ndocs/a.md:5 link gone.md\n  - docs/b.md: 1\n';
    assert.deepEqual(namesOf({ step: 'docs', text: docs }), [
      'docs/a.md:5 link gone.md',
      'docs/b.md: 1',
    ]);
    const commits =
      '⧗   input: Fix it\n✖   subject may not be empty [subject-empty]\n✖   found 1 problems\n';
    assert.deepEqual(namesOf({ step: 'commits', text: commits }), [
      'subject may not be empty [subject-empty] in "Fix it"',
    ]);
  });

  it('names each red test, and a file that did not load', () => {
    const reportPath = join(root, 'report.json');
    const testResults = [
      {
        name: join(root, 'a.test.ts'),
        status: 'failed',
        message: '',
        assertionResults: [
          { status: 'passed', title: 'fine', ancestorTitles: [], failureMessages: [] },
          {
            ...{ status: 'failed', title: 'keeps it', ancestorTitles: ['clip'] },
            failureMessages: ['too long\n  - a.ts: 602\n  at a'],
          },
        ],
      },
      {
        ...{ name: join(root, 'b.test.ts'), status: 'failed', assertionResults: [] },
        message: 'Cannot find module x',
      },
    ];
    writeFileSync(reportPath, JSON.stringify({ testResults, numTotalTests: 2 }));
    assert.deepEqual(testCountsOf({ reportPath }), { files: 2, tests: 2 });
    assert.deepEqual(redTestsOf({ reportPath, root }), [
      'a.test.ts > clip > keeps it: too long - a.ts: 602',
      'b.test.ts: Cannot find module x',
    ]);
    rmSync(reportPath);
  });
});

describe('contentKeyOf', () => {
  it('follows the content, committed or not, and nothing else', () => {
    const start = contentKeyOf({ root });
    assert.equal(contentKeyOf({ root }), start);
    write({ path: 'ignored.log', text: 'x' });
    assert.equal(contentKeyOf({ root }), start);
    write({ path: 'new.ts', text: 'x' });
    const withNew = contentKeyOf({ root });
    assert.notEqual(withNew, start);
    write({ path: 'new.ts', text: 'y' });
    assert.notEqual(contentKeyOf({ root }), withNew);
    rmSync(join(root, 'new.ts'));
    assert.equal(contentKeyOf({ root }), start);
  });

  it('leaves the index as it was', () => {
    write({ path: 'new.ts', text: 'x' });
    contentKeyOf({ root });
    assert.equal(git('status', '--porcelain').trim(), '?? new.ts');
    rmSync(join(root, 'new.ts'));
  });
});

describe('indexWithNewFiles', () => {
  it('lists a new file for a check that reads tracked files, and leaves the real index', () => {
    write({ path: 'new.md', text: 'x' });
    const path = indexWithNewFiles({ root, path: join(root, 'ignored.log') });
    const listed = execFileSync('git', ['ls-files'], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, GIT_INDEX_FILE: path },
    });
    assert.match(listed, /^new\.md$/m);
    assert.equal(git('status', '--porcelain').trim(), '?? new.md');
    ['new.md', 'ignored.log'].forEach((name) => rmSync(join(root, name)));
  });
});

describe('runStep', () => {
  const script = ({ code }) => ({ cwd: '.', command: process.execPath, args: ['-e', code] });
  const run = ({ runs }) =>
    runStep({
      step: { name: 'rules', runs, note: '' },
      ...{ root, logPath: join(root, '.gate-logs', 'rules.log'), packageDirs: {}, env: {} },
    });

  it('goes on after a red, keeps the whole log and names the red', () => {
    const verdict = run({
      runs: [
        script({ code: "console.log('  - first a.ts'); process.exit(1)" }),
        script({ code: "console.log('  - second b.ts'); process.exit(1)" }),
      ],
    });
    assert.equal(verdict.isRed, true);
    assert.deepEqual(verdict.names, ['first a.ts', 'second b.ts']);
    assert.equal(verdict.canKeep, true);
    assert.match(readFileSync(join(root, '.gate-logs', 'rules.log'), 'utf8'), /first[\s\S]*second/);
  });

  it('never keeps a red with no name, a killed run or a run out of memory', () => {
    const red = "console.log('  - a.ts');";
    for (const code of [
      'process.exit(1)',
      `${red} process.kill(process.pid, 'SIGKILL'); setTimeout(() => {}, 9000)`,
      `${red} console.log('JavaScript heap out of memory'); process.exit(1)`,
    ]) {
      const verdict = run({ runs: [script({ code })] });
      assert.equal(verdict.isRed, true);
      assert.equal(verdict.canKeep, false);
    }
  });

  it('is red when the command is not there', () => {
    const verdict = run({ runs: [{ cwd: '.', command: 'goodboy-no-such-tool', args: [] }] });
    assert.equal(verdict.isRed, true);
    assert.equal(verdict.canKeep, false);
  });
});

describe('the kept answer', () => {
  it('comes back with its log for the same key only', () => {
    const logPath = join(root, 'step.log');
    const store = verdictStore({ root });
    writeFileSync(logPath, 'whole log');
    store.write({ key: 'k1', logPath, verdict: { isRed: true } });
    writeFileSync(logPath, '');
    assert.equal(store.read({ key: 'k2', logPath }), null);
    assert.deepEqual(store.read({ key: 'k1', logPath }), { isRed: true });
    assert.equal(readFileSync(logPath, 'utf8'), 'whole log');
  });
});

describe('reportLines', () => {
  it('says what is red, where the log is and how many names it left out', () => {
    const names = Array.from({ length: 23 }, (_, index) => `red ${index}`);
    const verdict = { isRed: true, names, note: '', seconds: 3, at: '12:03' };
    const lines = reportLines({ name: 'lint', verdict, logPath: 'lint.log', isKept: true });
    assert.match(lines[0], /^lint +RED +same content as 12:03/);
    assert.equal(lines.length, 22);
    assert.equal(lines[21], '  and 3 more in the log');
  });
});
