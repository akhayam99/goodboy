import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { treeOf } from './treeOf.mjs';

const PROCESSES = [
  { id: 40, parent: 30, name: 'node.exe', started: 9_300 },
  { id: 10, parent: 1, name: 'goodboy-desktop.exe', started: 9_000 },
  { id: 30, parent: 20, name: 'cmd.exe', started: 9_200 },
  { id: 20, parent: 10, name: 'claude.exe', started: 9_100 },
  { id: 50, parent: 1, name: 'explorer.exe', started: 500 },
];

describe('treeOf', () => {
  it('finds every generation, in whatever order the system lists them', () => {
    const ids = treeOf({ processes: PROCESSES, root: 10 }).map(({ id }) => id);
    assert.deepEqual(ids, [40, 10, 30, 20]);
  });

  it('is empty once the process and what it started are gone', () => {
    assert.deepEqual(treeOf({ processes: PROCESSES, root: 77 }), []);
  });

  it('leaves out a process older than the one that now has the number of its parent', () => {
    const system = [
      { id: 60, parent: 10, name: 'csrss.exe', started: 100 },
      { id: 70, parent: 60, name: 'dwm.exe', started: 200 },
    ];
    const ids = treeOf({ processes: [...system, ...PROCESSES], root: 10 }).map(({ id }) => id);
    assert.deepEqual(ids, [40, 10, 30, 20]);
  });

  it('ends on a process that is its own parent', () => {
    const loop = [{ id: 0, parent: 0, name: 'System Idle Process', started: 0 }];
    assert.deepEqual(treeOf({ processes: loop, root: 0 }), loop);
  });
});
