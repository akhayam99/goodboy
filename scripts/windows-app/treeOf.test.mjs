import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { treeOf } from './treeOf.mjs';

const PROCESSES = [
  { id: 40, parent: 30, name: 'node.exe' },
  { id: 10, parent: 1, name: 'goodboy-desktop.exe' },
  { id: 30, parent: 20, name: 'cmd.exe' },
  { id: 20, parent: 10, name: 'claude.exe' },
  { id: 50, parent: 1, name: 'explorer.exe' },
];

describe('treeOf', () => {
  it('finds every generation, in whatever order the system lists them', () => {
    const ids = treeOf({ processes: PROCESSES, root: 10 }).map(({ id }) => id);
    assert.deepEqual(ids, [40, 10, 30, 20]);
  });

  it('is empty once the process and what it started are gone', () => {
    assert.deepEqual(treeOf({ processes: PROCESSES, root: 77 }), []);
  });

  it('ends on a process that is its own parent', () => {
    const loop = [{ id: 0, parent: 0, name: 'System Idle Process' }];
    assert.deepEqual(treeOf({ processes: loop, root: 0 }), loop);
  });
});
