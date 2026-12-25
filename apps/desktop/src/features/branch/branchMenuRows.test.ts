// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { BRANCH_MENU } from './branchPrimary';

describe('the branch menu', () => {
  it('has one order for every branch, in three groups', () => {
    expect(BRANCH_MENU.map((group) => group.map((row) => row.id))).toEqual([
      ['pullRequest.openOnGithub', 'pullRequest.copyLink', 'diff.copyBranch'],
      [
        'pullRequest.convertToDraft',
        'pullRequest.markReady',
        'pullRequest.mergeWhenGreen',
        'pullRequest.cancelAutoMerge',
        'diff.push',
        'diff.rebaseOnto',
        'diff.copySetupFiles',
        'diff.archiveSession',
      ],
      ['pullRequest.close'],
    ]);
  });

  it('takes each row from the controls that own it', () => {
    for (const { source, id } of BRANCH_MENU.flat()) {
      expect(id.startsWith(`${source}.`)).toBe(true);
    }
  });
});
