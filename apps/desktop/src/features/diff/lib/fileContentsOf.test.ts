// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { fileContentsOf } from './fileContentsOf';

type SectionParams = {
  readonly after?: string;
  readonly index?: string;
  readonly mode?: string;
  readonly hunk?: string;
};

const PATH = 'src/ledger/totals.ts';

const patchOf = ({
  after = 'rounded',
  index = '1111111..2222222',
  mode = '',
  hunk = '@@ -1 +1 @@',
}: SectionParams = {}): string =>
  `diff --git a/${PATH} b/${PATH}\n${mode}index ${index} 100644\n--- a/${PATH}\n+++ b/${PATH}\n${hunk}\n-before\n+${after}\n`;

const contentOf = (patch: string | null): string | null =>
  fileContentsOf({ patch })({ path: PATH });

const binaryPatch = (index: string): string =>
  `diff --git a/${PATH} b/${PATH}\nindex ${index} 100644\nBinary files a/${PATH} and b/${PATH} differ\n`;

describe('fileContentsOf', () => {
  it('knows nothing without a patch or for a file the patch does not hold', () => {
    expect(contentOf(null)).toBeNull();
    expect(contentOf('')).toBeNull();
    expect(fileContentsOf({ patch: patchOf() })({ path: 'src/other.ts' })).toBeNull();
  });

  it('changes with a line, a place and a mode', () => {
    const base = contentOf(patchOf());

    expect(contentOf(patchOf())).toBe(base);
    expect(contentOf(patchOf({ after: 'rounder' }))).not.toBe(base);
    expect(contentOf(patchOf({ hunk: '@@ -9 +9 @@' }))).not.toBe(base);
    expect(contentOf(patchOf({ mode: 'old mode 100644\nnew mode 100755\n' }))).not.toBe(base);
  });

  it('stays the same when only the object names of a text file moved', () => {
    expect(contentOf(patchOf({ index: '1111111..3333333' }))).toBe(contentOf(patchOf()));
  });

  it('keeps an index line that is part of the code', () => {
    const left = patchOf({ after: 'x\n+index aaa' });
    const right = patchOf({ after: 'x\n+index bbb' });

    expect(contentOf(left)).not.toBe(contentOf(right));
  });

  it('reads a binary file by its object names, the only thing that tells it apart', () => {
    expect(contentOf(binaryPatch('1111111..2222222'))).not.toBe(
      contentOf(binaryPatch('1111111..3333333')),
    );
  });
});
