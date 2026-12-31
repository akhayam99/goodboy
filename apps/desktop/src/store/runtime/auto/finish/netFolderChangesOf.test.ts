// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { aFolderChange, aFolderTurn } from '../testing/folderTurns';
import { netFolderChangesOf } from './netFolderChangesOf';

describe('what several runs changed together', () => {
  it('a file changed twice counts once, from its first text to its last', () => {
    const turns = [
      aFolderTurn({
        runId: 'run-2',
        finishedAtMs: 20,
        changes: [aFolderChange({ path: 'src/form.ts', beforeHash: 'b', afterHash: 'c' })],
      }),
      aFolderTurn({
        runId: 'run-1',
        finishedAtMs: 10,
        changes: [aFolderChange({ path: 'src/form.ts', beforeHash: 'a', afterHash: 'b' })],
      }),
    ];

    expect(netFolderChangesOf({ turns })).toEqual([
      { path: 'src/form.ts', change: 'modified', firstRunId: 'run-1', lastRunId: 'run-2' },
    ]);
  });

  it('a file put back as it was, and one added then deleted, are no change', () => {
    const turns = [
      aFolderTurn({
        runId: 'run-1',
        finishedAtMs: 10,
        changes: [
          aFolderChange({ path: 'src/form.ts', beforeHash: 'a', afterHash: 'b' }),
          aFolderChange({ path: 'draft.md', change: 'added', beforeHash: null, afterHash: 'd' }),
        ],
      }),
      aFolderTurn({
        runId: 'run-2',
        finishedAtMs: 20,
        changes: [
          aFolderChange({ path: 'src/form.ts', beforeHash: 'b', afterHash: 'a' }),
          aFolderChange({ path: 'draft.md', change: 'deleted', beforeHash: 'd', afterHash: null }),
        ],
      }),
    ];

    expect(netFolderChangesOf({ turns })).toEqual([]);
  });

  it('a file added then changed is added, and one changed then deleted is deleted', () => {
    const turns = [
      aFolderTurn({
        runId: 'run-1',
        finishedAtMs: 10,
        changes: [
          aFolderChange({ path: 'a.ts', change: 'added', beforeHash: null, afterHash: 'a' }),
          aFolderChange({ path: 'b.ts', beforeHash: 'a', afterHash: 'b' }),
        ],
      }),
      aFolderTurn({
        runId: 'run-2',
        finishedAtMs: 20,
        changes: [
          aFolderChange({ path: 'a.ts', beforeHash: 'a', afterHash: 'b' }),
          aFolderChange({ path: 'b.ts', change: 'deleted', beforeHash: 'b', afterHash: null }),
        ],
      }),
    ];

    expect(netFolderChangesOf({ turns }).map(({ path, change }) => [path, change])).toEqual([
      ['a.ts', 'added'],
      ['b.ts', 'deleted'],
    ]);
  });

  it('a file whose hashes were not kept still counts as changed', () => {
    const turns = [
      aFolderTurn({
        runId: 'run-1',
        finishedAtMs: 10,
        changes: [aFolderChange({ path: 'photo.png', beforeHash: null, afterHash: null })],
      }),
    ];

    expect(netFolderChangesOf({ turns })).toHaveLength(1);
  });
});
