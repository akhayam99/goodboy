import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { contentKeyOf } from './lib/check/contentKeyOf.mjs';
import { isWrittenSince } from './lib/check/isWrittenSince.mjs';
import { verdictStore } from './lib/check/verdictStore.mjs';

const CLIP = 'apps/desktop/src/clip.ts';
const INSTALLED = 'node_modules/.pnpm/lock.yaml';
const NOW = new Date(2027, 0, 2, 12);
let root = '';

const write = ({ path, text }) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};
const git = (...args) =>
  execFileSync(
    'git',
    ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'core.hooksPath=/', ...args],
    { cwd: root, encoding: 'utf8' },
  );
const keyOf = ({ env = {}, now = NOW } = {}) => contentKeyOf({ root, env, now });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'goodboy-kept-'));
  git('init', '-q', '-b', 'main');
  write({ path: '.gitignore', text: 'node_modules\nbuild/\n' });
  write({ path: CLIP, text: 'export const clip = 1;\n' });
  git('add', '-A');
  git('commit', '-q', '-m', 'start');
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('a kept answer is for the same content only', () => {
  it('ends with a new file, and is the same before and after its commit', () => {
    const start = keyOf();
    write({ path: 'apps/desktop/src/new.ts', text: 'x' });
    const withNew = keyOf();
    assert.notEqual(withNew, start);
    git('add', '-A');
    git('commit', '-q', '-m', 'new');
    assert.equal(keyOf(), withNew);
  });

  it('ends with an edit of the same length in the second of the last git add', () => {
    const start = keyOf();
    const second = Math.floor(Date.now() / 1000) - 100;
    utimesSync(join(root, CLIP), second, second);
    git('add', '-A');
    const index = join(root, '.git', 'index');
    utimesSync(index, second, second);
    write({ path: CLIP, text: 'export const clip = 2;\n' });
    utimesSync(join(root, CLIP), second, second);
    assert.notEqual(keyOf(), start);
    assert.equal(Math.floor(statSync(index).mtimeMs / 1000), second);
  });

  it('ends with a file that git was told not to look at', () => {
    for (const flag of ['assume-unchanged', 'skip-worktree']) {
      git('update-index', `--${flag}`, CLIP);
      const start = keyOf();
      write({ path: CLIP, text: `export const clip = '${flag}';\n` });
      assert.notEqual(keyOf(), start, flag);
      git('update-index', `--no-${flag}`, CLIP);
    }
  });

  it('ends with an ignored source file, which a test can import', () => {
    write({ path: 'apps/desktop/src/build/a.ts', text: '1' });
    const start = keyOf();
    write({ path: 'apps/desktop/src/build/a.ts', text: '2' });
    assert.notEqual(keyOf(), start);
  });

  it('ends with an install of other packages, for the website too, and not with its hour', () => {
    write({ path: INSTALLED, text: 'a@1' });
    write({ path: 'node_modules/.modules.yaml', text: '{\n  "prunedAt": "Fri",\n  "a": 1\n}\n' });
    const start = keyOf();
    write({ path: 'node_modules/.modules.yaml', text: '{\n  "prunedAt": "Sat",\n  "a": 1\n}\n' });
    assert.equal(keyOf(), start);
    write({ path: INSTALLED, text: 'a@2' });
    const other = keyOf();
    assert.notEqual(other, start);
    write({ path: `website/${INSTALLED}`, text: 'b@1' });
    assert.notEqual(keyOf(), other);
  });

  it('ends with a variable that changes a run, and not with the others', () => {
    const start = keyOf();
    for (const name of ['TZ', 'CI', 'NODE_OPTIONS', 'GOODBOY_UPDATE_BASELINE']) {
      assert.notEqual(keyOf({ env: { [name]: '1' } }), start, name);
    }
    const others = { PATH: '/x', GOODBOY_SESSION_ID: 's', COREPACK_ROOT: '/c' };
    assert.equal(keyOf({ env: { ...others, CARGO_TARGET_DIR: '/t' } }), start);
  });

  it('ends with the day', () => {
    assert.notEqual(keyOf({ now: new Date(2027, 0, 3, 0, 1) }), keyOf());
  });
});

describe('a file written while the check runs', () => {
  it('is seen also when its old text is back', () => {
    const past = Date.now() + 1;
    while (Date.now() <= past) {
      continue;
    }
    const time = Date.now();
    assert.equal(isWrittenSince({ root, time }), false);
    write({ path: CLIP, text: 'broken' });
    write({ path: CLIP, text: 'export const clip = 1;\n' });
    assert.equal(git('status', '--porcelain'), '');
    assert.equal(isWrittenSince({ root, time }), true);
  });
});

describe('the store of answers', () => {
  it('forgets a green when the same content turns red', () => {
    const logPath = join(root, 'step.log');
    const store = verdictStore({ root });
    writeFileSync(logPath, 'log');
    store.write({ key: 'k', logPath, verdict: { isRed: false } });
    assert.deepEqual(store.read({ key: 'k', logPath }), { isRed: false });
    store.forget({ key: 'k' });
    assert.equal(store.read({ key: 'k', logPath }), null);
  });
});
