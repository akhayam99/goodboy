// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { parseUnifiedDiff } from '@goodboy/core/github';
import { findLinesOf } from './findLinesOf';

const PATCH = `diff --git a/src/refunds.ts b/src/refunds.ts
index 1111111..2222222 100644
--- a/src/refunds.ts
+++ b/src/refunds.ts
@@ -8,2 +8,2 @@ export const refund
 const fee = 1;
-const before = 2;
+const after = 2;
`;

const FILES = parseUnifiedDiff(PATCH);

const LINES = [
  ['path', 'src/refunds.ts'],
  ['hunk:0', 'export const refund'],
  ['new:8', 'const fee = 1;'],
  ['old:9', 'const before = 2;'],
  ['new:9', 'const after = 2;'],
];

const spotsOf = (params: Parameters<typeof findLinesOf>[0]) =>
  findLinesOf(params)?.map(({ spot, text }) => [spot, text]) ?? null;

describe('findLinesOf', () => {
  it('reads the files that hold their own lines', () => {
    expect(spotsOf({ files: FILES, wholePatch: undefined })).toEqual(LINES);
  });

  it('reads the patch for a file whose lines were never loaded', () => {
    const files = FILES.map((file) => ({ ...file, hunks: [] }));

    expect(spotsOf({ files, wholePatch: PATCH })).toEqual(LINES);
  });

  it('knows nothing while the patch is not read', () => {
    expect(spotsOf({ files: FILES, wholePatch: null })).toBeNull();
  });
});
