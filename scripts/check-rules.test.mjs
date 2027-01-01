import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { changedFiles, findOffenses, unknownArgs } from './check-rules.mjs';

const NO_BASELINE = { core: {}, guards: {} };

describe('findOffenses', () => {
  it('prints one line per new offense with its hint', () => {
    const lines = findOffenses({
      files: [
        {
          path: 'apps/desktop/src-tauri/src/a.rs',
          text: 'fn a() {\n    if x {\n    } else {\n    }\n}',
        },
      ],
      baselines: NO_BASELINE,
    });
    assert.equal(lines.length, 1);
    assert.match(
      lines[0],
      /rust-else apps\/desktop\/src-tauri\/src\/a\.rs: 1 \(baseline 0\) at line 3/,
    );
    assert.match(lines[0], /guard clause/);
  });

  it('passes a file at its baseline and fails above it', () => {
    const files = [
      {
        path: 'apps/desktop/src/features/x/Row.tsx',
        text: '<div className="mt-2">\n<div className="mb-2">',
      },
    ];
    const guards = { 'sibling-margin': { 'apps/desktop/src/features/x/Row.tsx': 2 } };
    assert.deepEqual(findOffenses({ files, baselines: { core: {}, guards } }), []);
    const lower = { 'sibling-margin': { 'apps/desktop/src/features/x/Row.tsx': 1 } };
    assert.equal(findOffenses({ files, baselines: { core: {}, guards: lower } }).length, 1);
  });

  it('reads the core ledger for an old rule on a core file', () => {
    const files = [{ path: 'apps/desktop/src/a.ts', text: 'if (a) {\n} else {\n}' }];
    const core = { 'else-branch': { 'apps/desktop/src/a.ts': 1 } };
    assert.deepEqual(findOffenses({ files, baselines: { core, guards: {} } }), []);
    assert.equal(findOffenses({ files, baselines: NO_BASELINE }).length, 1);
  });

  it('skips a file no rule scans', () => {
    const files = [
      { path: 'docs/a.md', text: '} else {' },
      { path: 'apps/desktop/src/vite-env.d.ts', text: 'const a: any = 1;' },
    ];
    assert.deepEqual(findOffenses({ files, baselines: NO_BASELINE }), []);
  });

  it('returns nothing for an empty list', () => {
    assert.deepEqual(findOffenses({ files: [], baselines: NO_BASELINE }), []);
  });
});

const BREACH = 'export const addAll = (a: number, b: number) => a + b;\n';
const CHANGED = 'packages/core/src/changed.ts';
const COMMITTED = 'packages/core/src/committed.ts';
const NEW = 'packages/core/src/new.ts';
const GONE = 'packages/core/src/gone.ts';

const withRepo = ({ run }) => {
  const root = mkdtempSync(join(tmpdir(), 'check-rules-'));
  const git = (...args) => execFileSync('git', args, { cwd: root, stdio: 'pipe' });
  const write = ({ path, text }) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const commit = () => {
    git('add', '-A');
    git(
      ...['-c', 'user.name=t', '-c', 'user.email=t@example.invalid'],
      ...['-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'step'],
    );
  };
  try {
    git('init', '-q', '-b', 'main');
    [CHANGED, GONE].forEach((path) => write({ path, text: 'export const one = 1;\n' }));
    commit();
    return run({ root, git, write, commit });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};

const offendersOf = ({ files }) =>
  findOffenses({ files, baselines: NO_BASELINE }).map((line) => line.split(/[ :]+/)[3]);

describe('changedFiles', () => {
  it('reads a breach in a committed, a changed and a new file, and skips a deleted one', () => {
    withRepo({
      run: ({ root, git, write, commit }) => {
        git('branch', 'base');
        write({ path: COMMITTED, text: BREACH });
        commit();
        write({ path: CHANGED, text: BREACH });
        write({ path: NEW, text: BREACH });
        rmSync(join(root, GONE));
        const files = changedFiles({ root, base: 'base' });
        assert.deepEqual(files.map(({ path }) => path).sort(), [CHANGED, COMMITTED, NEW]);
        assert.deepEqual(offendersOf({ files }).sort(), [CHANGED, COMMITTED, NEW]);
      },
    });
  });

  it('names the base it cannot find', () => {
    withRepo({
      run: ({ root }) =>
        assert.throws(() => changedFiles({ root, base: 'nope' }), /base ref nope not found/),
    });
  });
});

describe('arguments', () => {
  it('knows its flags and the base after --diff', () => {
    assert.deepEqual(unknownArgs({ args: ['--diff', 'origin/main'] }), []);
    assert.deepEqual(unknownArgs({ args: ['--staged'] }), []);
    assert.deepEqual(unknownArgs({ args: ['--files', 'a.ts'] }), ['--files', 'a.ts']);
  });

  it('fails on a flag it does not know instead of saying rules ok', () => {
    const script = join(dirname(fileURLToPath(import.meta.url)), 'check-rules.mjs');
    const result = spawnSync(process.execPath, [script, '--nonsense'], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /--nonsense is not an option/);
    assert.equal(result.stdout, '');
  });
});
