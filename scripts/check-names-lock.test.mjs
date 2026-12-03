import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import {
  EXCEPTION_RULE,
  LOCK_PATH,
  changedPathsOf,
  findLockProblems,
  readAtBase,
} from './check-names-lock.mjs';

const NAMES_PATH = 'apps/desktop/src/shared/utils/names.ts';
const RETIRED_SHARED = 'apps/desktop/src/__tests__/regressions/retiredNames.ts';
const RETIRED_FILE = 'apps/desktop/src/__tests__/regressions/retired/open.ts';
const RECIPE_MEASURED = 'apps/desktop/src/__tests__/regressions/measuredNamesLock.ts';
const RECIPE_FORMER = 'apps/desktop/src/__tests__/regressions/formerBlockOf.ts';

const lockOf = ({ names = 'n1', former = 'f1', retired = 'r1' } = {}) =>
  JSON.stringify({ names, former, retired });

const freeze = ({
  count = 3,
  reason = 'rename of Harborline lenses',
  release = '0.48.0',
} = {}) => ({
  rule: EXCEPTION_RULE,
  file: LOCK_PATH,
  count,
  reason,
  release,
});

const problems = ({
  base,
  head,
  changedPaths = [],
  exceptions = [freeze()],
  baseExceptions = [],
}) =>
  findLockProblems({
    baseText: base === null ? null : lockOf(base),
    headText: head === null ? null : lockOf(head),
    changedPaths,
    exceptions,
    baseExceptions,
  });

describe('names freeze lock', () => {
  it('passes when the lock is new', () => {
    assert.deepEqual(problems({ base: null, head: {}, exceptions: [] }), []);
  });

  it('passes when the lock did not move, with no exception', () => {
    assert.deepEqual(
      problems({ base: {}, head: {}, changedPaths: [NAMES_PATH], exceptions: [] }),
      [],
    );
  });

  it('fails when the names hash moved and names.ts did not', () => {
    const found = problems({ base: {}, head: { names: 'n2' }, changedPaths: [LOCK_PATH] });
    assert.equal(found.length, 1);
    assert.match(found[0], /names hash changed/);
  });

  it('fails when the former hash moved and names.ts did not', () => {
    const found = problems({
      base: {},
      head: { former: 'f2' },
      changedPaths: [LOCK_PATH, RETIRED_SHARED],
    });
    assert.equal(found.length, 1);
    assert.match(found[0], /former hash changed/);
  });

  it('passes when names.ts changed with the names and former hashes and the owner entry', () => {
    assert.deepEqual(
      problems({
        base: {},
        head: { names: 'n2', former: 'f2' },
        changedPaths: [LOCK_PATH, NAMES_PATH],
        exceptions: [freeze({ count: 2 })],
      }),
      [],
    );
  });

  it('fails when the retired hash moved and no retired file did', () => {
    const found = problems({
      base: {},
      head: { retired: 'r2' },
      changedPaths: [LOCK_PATH, NAMES_PATH],
    });
    assert.equal(found.length, 1);
    assert.match(found[0], /retired hash changed/);
  });

  it('passes when the shared retired list changed with the retired hash and the owner entry', () => {
    assert.deepEqual(
      problems({ base: {}, head: { retired: 'r2' }, changedPaths: [LOCK_PATH, RETIRED_SHARED] }),
      [],
    );
  });

  it('passes when a file under retired changed with the retired hash and the owner entry', () => {
    assert.deepEqual(
      problems({ base: {}, head: { retired: 'r2' }, changedPaths: [LOCK_PATH, RETIRED_FILE] }),
      [],
    );
  });

  it('reports every hash that moved with no source, and no owner entry', () => {
    const found = problems({
      base: {},
      head: { names: 'n2', former: 'f2', retired: 'r2' },
      changedPaths: [LOCK_PATH],
      exceptions: [],
    });
    assert.equal(found.length, 4);
  });

  it('fails when the lock is deleted', () => {
    const found = problems({ base: {}, head: null, changedPaths: [LOCK_PATH] });
    assert.equal(found.length, 1);
    assert.match(found[0], /deleted/);
  });

  it('rejects a lock without a string hash', () => {
    assert.throws(
      () =>
        findLockProblems({
          baseText: lockOf(),
          headText: JSON.stringify({ names: 1 }),
          changedPaths: [],
        }),
      /string hash/,
    );
  });
});

describe('names freeze owner entry', () => {
  const moved = { base: {}, head: { names: 'n2' }, changedPaths: [LOCK_PATH, NAMES_PATH] };

  it('fails when a hash moved with the source but no owner entry', () => {
    const found = problems({ ...moved, exceptions: [] });
    assert.equal(found.length, 1);
    assert.match(found[0], /no new "names-freeze" entry/);
    assert.match(found[0], /only the owner adds one/);
  });

  it('passes with a fresh entry for the lock', () => {
    assert.deepEqual(problems({ ...moved, exceptions: [freeze({ count: 1 })] }), []);
  });

  it('fails when the entry names another rule', () => {
    const found = problems({ ...moved, exceptions: [{ ...freeze(), rule: 'new' }] });
    assert.equal(found.length, 1);
  });

  it('fails when the entry names another file', () => {
    const found = problems({ ...moved, exceptions: [{ ...freeze(), file: NAMES_PATH }] });
    assert.equal(found.length, 1);
  });

  it('fails when the entry count is below the hashes that moved', () => {
    const found = problems({
      base: {},
      head: { names: 'n2', former: 'f2' },
      changedPaths: [LOCK_PATH, NAMES_PATH],
      exceptions: [freeze({ count: 1 })],
    });
    assert.equal(found.length, 1);
  });

  it('fails when the entry has no reason', () => {
    const found = problems({ ...moved, exceptions: [freeze({ reason: ' ' })] });
    assert.equal(found.length, 1);
  });

  it('fails when the entry has no release', () => {
    const found = problems({ ...moved, exceptions: [freeze({ release: '' })] });
    assert.equal(found.length, 1);
  });

  it('fails when the only entry was already at the base: one approval is not a standing pass', () => {
    const found = problems({
      ...moved,
      exceptions: [freeze()],
      baseExceptions: [freeze()],
    });
    assert.equal(found.length, 1);
  });

  it('passes when an old entry stays and a new one is added', () => {
    assert.deepEqual(
      problems({
        ...moved,
        exceptions: [freeze({ release: '0.47.0' }), freeze({ release: '0.48.0' })],
        baseExceptions: [freeze({ release: '0.47.0' })],
      }),
      [],
    );
  });

  it('adds both the source problem and the entry problem when both are missing', () => {
    const found = problems({
      base: {},
      head: { names: 'n2' },
      changedPaths: [LOCK_PATH],
      exceptions: [],
    });
    assert.equal(found.length, 2);
  });
});

describe('names freeze hash recipe', () => {
  it('accepts a change to measuredNamesLock.ts as the source of every hash', () => {
    assert.deepEqual(
      problems({
        base: {},
        head: { names: 'n2', former: 'f2', retired: 'r2' },
        changedPaths: [LOCK_PATH, RECIPE_MEASURED],
      }),
      [],
    );
  });

  it('accepts a change to formerBlockOf.ts as the source of every hash', () => {
    assert.deepEqual(
      problems({
        base: {},
        head: { names: 'n2', former: 'f2', retired: 'r2' },
        changedPaths: [LOCK_PATH, RECIPE_FORMER],
      }),
      [],
    );
  });

  it('names the recipe files in the failure text', () => {
    const found = problems({ base: {}, head: { names: 'n2' }, changedPaths: [LOCK_PATH] });
    assert.match(found[0], /measuredNamesLock\.ts/);
    assert.match(found[0], /formerBlockOf\.ts/);
  });
});

describe('names freeze git reads', () => {
  const roots = [];
  const gitIn = ({ root, args }) =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const writeIn = ({ root, path, text }) => {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
  };
  const repoWith = ({ files }) => {
    const root = mkdtempSync(join(tmpdir(), 'names-lock-'));
    roots.push(root);
    gitIn({ root, args: ['init', '--quiet'] });
    gitIn({ root, args: ['config', 'user.email', 'dev@example.com'] });
    gitIn({ root, args: ['config', 'user.name', 'Dev'] });
    gitIn({ root, args: ['config', 'commit.gpgsign', 'false'] });
    files.forEach(({ path, text }) => writeIn({ root, path, text }));
    gitIn({ root, args: ['add', '-A'] });
    gitIn({ root, args: ['commit', '--quiet', '-m', 'base'] });
    return { root, from: gitIn({ root, args: ['rev-parse', 'HEAD'] }).trim() };
  };

  after(() => {
    roots.forEach((root) => rmSync(root, { recursive: true, force: true }));
  });

  it('reads a path that exists at the base', () => {
    const { root, from } = repoWith({ files: [{ path: LOCK_PATH, text: lockOf() }] });
    assert.equal(readAtBase({ from, path: LOCK_PATH, root }), lockOf());
  });

  it('returns null for a path that is absent at the base', () => {
    const { root, from } = repoWith({ files: [{ path: 'other.txt', text: 'x' }] });
    assert.equal(readAtBase({ from, path: LOCK_PATH, root }), null);
  });

  it('throws when git cannot read the base object', () => {
    const { root } = repoWith({ files: [{ path: LOCK_PATH, text: lockOf() }] });
    assert.throws(() =>
      readAtBase({ from: '0123456789012345678901234567890123456789', path: LOCK_PATH, root }),
    );
  });

  it('throws when the folder is not a git repository', () => {
    const root = mkdtempSync(join(tmpdir(), 'names-lock-plain-'));
    roots.push(root);
    assert.throws(() => readAtBase({ from: 'HEAD', path: LOCK_PATH, root }));
  });

  it('sees a working tree edit that is not committed', () => {
    const { root, from } = repoWith({ files: [{ path: NAMES_PATH, text: 'a' }] });
    writeIn({ root, path: NAMES_PATH, text: 'b' });
    assert.deepEqual(changedPathsOf({ from, root }), [NAMES_PATH]);
  });

  it('sees a staged edit that is not committed', () => {
    const { root, from } = repoWith({ files: [{ path: NAMES_PATH, text: 'a' }] });
    writeIn({ root, path: NAMES_PATH, text: 'b' });
    gitIn({ root, args: ['add', NAMES_PATH] });
    assert.deepEqual(changedPathsOf({ from, root }), [NAMES_PATH]);
  });

  it('sees a new untracked file under retired', () => {
    const { root, from } = repoWith({ files: [{ path: 'other.txt', text: 'x' }] });
    writeIn({ root, path: RETIRED_FILE, text: 'export const x = 1;' });
    assert.deepEqual(changedPathsOf({ from, root }), [RETIRED_FILE]);
  });

  it('sees a committed edit after the base', () => {
    const { root, from } = repoWith({ files: [{ path: NAMES_PATH, text: 'a' }] });
    writeIn({ root, path: NAMES_PATH, text: 'b' });
    gitIn({ root, args: ['commit', '--quiet', '-am', 'edit'] });
    assert.deepEqual(changedPathsOf({ from, root }), [NAMES_PATH]);
  });

  it('lists nothing when nothing changed', () => {
    const { root, from } = repoWith({ files: [{ path: NAMES_PATH, text: 'a' }] });
    assert.deepEqual(changedPathsOf({ from, root }), []);
  });
});
