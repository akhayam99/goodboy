import { beforeEach, describe, expect, it, vi } from 'vitest';

const { changedFiles } = vi.hoisted(() => ({ changedFiles: vi.fn() }));

vi.mock('../../../../features/worktree/worktree', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../features/worktree/worktree')>()),
  worktreeChangedFiles: changedFiles,
}));

import { queueMountDiff } from './queueMountDiff';

const SUMMARY = { paths: ['a.ts'], additions: 142, deletions: 37, numstat: '' };

beforeEach(() => {
  changedFiles.mockReset();
});

describe('queueMountDiff', () => {
  it('reads three folders at a time, however many cards ask', async () => {
    const open: Array<() => void> = [];
    changedFiles.mockImplementation(
      () => new Promise((resolve) => open.push(() => resolve(SUMMARY))),
    );
    const asked = Array.from({ length: 8 }, (_, index) =>
      queueMountDiff({ worktreePath: `/tmp/crowd-${index}`, baseBranch: null, revision: 'r1' }),
    );

    expect(changedFiles).toHaveBeenCalledTimes(3);
    open[0]?.();
    await asked[0];
    await vi.waitFor(() => expect(changedFiles).toHaveBeenCalledTimes(4));
    while (open.length < 8) {
      open.forEach((finish) => finish());
      await Promise.resolve();
    }
    open.forEach((finish) => finish());
    expect(await Promise.all(asked)).toHaveLength(8);
  });

  it('reads a folder again only after a turn ends', async () => {
    changedFiles.mockResolvedValue(SUMMARY);
    const target = { worktreePath: '/tmp/again', baseBranch: 'main' };

    await queueMountDiff({ ...target, revision: 'r1' });
    await queueMountDiff({ ...target, revision: 'r1' });
    expect(changedFiles).toHaveBeenCalledTimes(1);
    expect(await queueMountDiff({ ...target, revision: 'r2' })).toEqual({
      additions: 142,
      deletions: 37,
    });
    expect(changedFiles).toHaveBeenCalledTimes(2);
  });

  it('says nothing for a folder it cannot read, and goes on with the next', async () => {
    changedFiles.mockRejectedValueOnce(new Error('no base')).mockResolvedValueOnce(SUMMARY);

    expect(
      await queueMountDiff({ worktreePath: '/tmp/gone', baseBranch: null, revision: 'r1' }),
    ).toBeNull();
    expect(
      await queueMountDiff({ worktreePath: '/tmp/here', baseBranch: null, revision: 'r1' }),
    ).toEqual({ additions: 142, deletions: 37 });
  });
});
