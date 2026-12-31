import { describe, expect, it, vi } from 'vitest';
import { diskBranchOf } from './diskBranchOf';

const FOLDER = '/repo/web-app/.goodboy/worktrees/loading';
const ATTACHED = { worktreePath: FOLDER, isAttached: true };

describe('diskBranchOf', () => {
  it('reads the branch the folder is on now', async () => {
    const readBranch = vi.fn(async () => 'fix/loading-race');

    expect(await diskBranchOf({ view: ATTACHED, readBranch })).toBe('fix/loading-race');
    expect(readBranch).toHaveBeenCalledWith({ worktreePath: FOLDER });
  });

  it.each([
    ['a detached head', async () => null],
    ['an empty name', async () => ''],
    [
      'a failed read',
      async () => {
        throw new Error('not a git folder');
      },
    ],
  ])('returns null on %s so the stored name stays', async (_name, readBranch) => {
    expect(await diskBranchOf({ view: ATTACHED, readBranch })).toBeNull();
  });

  it('does not read a mount with no folder or one that is not attached', async () => {
    const readBranch = vi.fn(async () => 'x');
    const noFolder = { worktreePath: null, isAttached: true };
    const detached = { worktreePath: FOLDER, isAttached: false };

    expect(await diskBranchOf({ view: noFolder, readBranch })).toBeNull();
    expect(await diskBranchOf({ view: detached, readBranch })).toBeNull();
    expect(readBranch).not.toHaveBeenCalled();
  });
});
