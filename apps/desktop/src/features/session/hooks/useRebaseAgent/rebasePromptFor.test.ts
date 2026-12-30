import { brandId, type MountId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { rebasePromptFor } from './rebasePromptFor';
import { resumeRebasePromptFor } from './resumeRebasePromptFor';

const TARGET = {
  baseBranch: 'main',
  mountId: brandId<MountId>({ value: 'mount-1' }),
  worktreePath: '/worktrees/goal/ledger-core',
};

describe('the prompts of a rebase', () => {
  it('keep every character on a Mac and on Linux', async () => {
    const target = { ...TARGET, isWindows: false };

    await expect(
      `${[rebasePromptFor(target), resumeRebasePromptFor(target)].join('\n\n---\n\n')}\n`,
    ).toMatchFileSnapshot('./__snapshots__/rebase-prompts.txt');
  });

  it.each([
    ['a rebase', rebasePromptFor],
    ['a rebase that stopped halfway', resumeRebasePromptFor],
  ])('name the plain word of Windows for %s', (_name, promptFor) => {
    const text = promptFor({ ...TARGET, isWindows: true });

    expect(text).toContain('with goodboy query github push --mount mount-1 --force-with-lease;');
    expect(text).not.toContain('GOODBOY_BIN');
  });
});
