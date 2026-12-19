import { describe, expect, it, vi } from 'vitest';
import { diskBranchOf } from './diskBranchOf';

const FOLDER = '/repo/web-app/.goodboy/worktrees/loading';
const ATTACHED = { worktreePath: FOLDER, isAttached: true };

describe('diskBranchOf', () => {
  it('reads the branch the folder is on now', async () => {
    const readStatus = vi.fn(async () => ({ branch: 'fix/loading-race' }));

    expect(await diskBranchOf({ view: ATTACHED, readStatus })).toBe('fix/loading-race');
    expect(readStatus).toHaveBeenCalledWith({ worktreePath: FOLDER });
  });

  it.each([
    ['a detached head', async () => ({ branch: null })],
    ['an empty name', async () => ({ branch: '' })],
    [
      'a failed read',
      async () => {
        throw new Error('not a git folder');
      },
    ],
  ])('returns null on %s so the stored name stays', async (_name, readStatus) => {
    expect(await diskBranchOf({ view: ATTACHED, readStatus })).toBeNull();
  });

  it('does not read a mount with no folder or one that is not attached', async () => {
    const readStatus = vi.fn(async () => ({ branch: 'x' }));
    const noFolder = { worktreePath: null, isAttached: true };
    const detached = { worktreePath: FOLDER, isAttached: false };

    expect(await diskBranchOf({ view: noFolder, readStatus })).toBeNull();
    expect(await diskBranchOf({ view: detached, readStatus })).toBeNull();
    expect(readStatus).not.toHaveBeenCalled();
  });
});
