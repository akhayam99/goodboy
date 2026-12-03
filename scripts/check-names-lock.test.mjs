import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LOCK_PATH, findLockProblems } from './check-names-lock.mjs';

const NAMES_PATH = 'apps/desktop/src/shared/utils/names.ts';
const RETIRED_SHARED = 'apps/desktop/src/__tests__/regressions/retiredNames.ts';
const RETIRED_FILE = 'apps/desktop/src/__tests__/regressions/retired/open.ts';

const lockOf = ({ names = 'n1', former = 'f1', retired = 'r1' } = {}) =>
  JSON.stringify({ names, former, retired });

const problems = ({ base, head, changedPaths = [] }) =>
  findLockProblems({
    baseText: base === null ? null : lockOf(base),
    headText: head === null ? null : lockOf(head),
    changedPaths,
  });

describe('names freeze lock', () => {
  it('passes when the lock is new', () => {
    assert.deepEqual(problems({ base: null, head: {} }), []);
  });

  it('passes when the lock did not move', () => {
    assert.deepEqual(problems({ base: {}, head: {}, changedPaths: [NAMES_PATH] }), []);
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

  it('passes when names.ts changed with the names and former hashes', () => {
    assert.deepEqual(
      problems({
        base: {},
        head: { names: 'n2', former: 'f2' },
        changedPaths: [LOCK_PATH, NAMES_PATH],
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

  it('passes when the shared retired list changed with the retired hash', () => {
    assert.deepEqual(
      problems({ base: {}, head: { retired: 'r2' }, changedPaths: [LOCK_PATH, RETIRED_SHARED] }),
      [],
    );
  });

  it('passes when a file under retired changed with the retired hash', () => {
    assert.deepEqual(
      problems({ base: {}, head: { retired: 'r2' }, changedPaths: [LOCK_PATH, RETIRED_FILE] }),
      [],
    );
  });

  it('reports every hash that moved with no source', () => {
    const found = problems({
      base: {},
      head: { names: 'n2', former: 'f2', retired: 'r2' },
      changedPaths: [LOCK_PATH],
    });
    assert.equal(found.length, 3);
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
