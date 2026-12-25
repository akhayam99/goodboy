import { describe, expect, it } from 'vitest';
import { parseUnifiedDiff } from '@goodboy/core/github';
import { BRANCH_FILES_PATCH, RENAMED_PATH } from './contextDiffPatch';

describe('branch-files mock patch', () => {
  const files = parseUnifiedDiff(BRANCH_FILES_PATCH);

  it('carries a rename with its old path and a deleted file', () => {
    expect(files.find((file) => file.path === RENAMED_PATH)).toMatchObject({
      status: 'renamed',
      oldPath: 'src/ledger/client.ts',
    });
    expect(files.find((file) => file.path === 'src/webhooks/seenEvents.ts')).toMatchObject({
      status: 'deleted',
      additions: 0,
      deletions: 10,
    });
  });
});
