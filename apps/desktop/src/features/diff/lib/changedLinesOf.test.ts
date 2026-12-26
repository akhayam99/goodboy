import { describe, expect, it } from 'vitest';
import type { FileDiff } from '@goodboy/types';
import { changedLinesOf } from './changedLinesOf';

const FILE: FileDiff = {
  path: 'src/webhooks/applyWebhook.ts',
  status: 'modified',
  additions: 2,
  deletions: 1,
  binary: false,
  hunks: [
    {
      header: '@@ -1,3 +1,4 @@',
      oldStart: 1,
      oldLines: 3,
      newStart: 1,
      newLines: 4,
      lines: [
        { kind: 'add', oldLine: null, newLine: 1, text: "import { log } from '../log';" },
        { kind: 'context', oldLine: 1, newLine: 2, text: 'const first = 1;' },
        { kind: 'del', oldLine: 2, newLine: null, text: 'throw error;' },
        { kind: 'add', oldLine: null, newLine: 3, text: 'log.warn(error);' },
      ],
    },
  ],
};

describe('changedLinesOf', () => {
  it('keeps the changed lines only, in blocks, each with the number of its own side', () => {
    expect(
      changedLinesOf({ file: FILE }).map((block) =>
        block.map(({ line, number }) => [line.kind, number]),
      ),
    ).toEqual([
      [['add', 1]],
      [
        ['del', 2],
        ['add', 3],
      ],
    ]);
  });
});
