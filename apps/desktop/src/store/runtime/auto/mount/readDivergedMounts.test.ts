import { describe, expect, it, vi } from 'vitest';
import type { PickableMount } from '@goodboy/core/auto';
import type { GitDistance } from '@goodboy/types';
import { readDivergedMounts } from './readDivergedMounts';

const mount = (id: string, overrides: Partial<PickableMount> = {}): PickableMount => ({
  id,
  mountName: 'ledger-core',
  branch: `ak/${id}`,
  projectId: 'project-ledger-core',
  worktreePath: `/work/${id}`,
  revision: 1,
  isAttached: true,
  diskState: 'present',
  ...overrides,
});

const known = (ahead: number, behind: number): GitDistance => ({
  kind: 'known',
  ahead,
  behind,
});

describe('the mounts that diverged from origin', () => {
  it('lists only a mount that is ahead and behind', async () => {
    const distances: Record<string, GitDistance> = {
      '/work/a': known(10, 3),
      '/work/b': known(2, 0),
      '/work/c': known(0, 4),
      '/work/d': { kind: 'unknown', reason: 'no-upstream' },
    };

    const diverged = await readDivergedMounts({
      mounts: ['a', 'b', 'c', 'd'].map((id) => mount(id)),
      readStatus: async ({ worktreePath }) => ({ upstreamDistance: distances[worktreePath] }),
    });

    expect(diverged).toEqual([{ id: 'a', branch: 'ak/a', ahead: 10, behind: 3 }]);
  });

  it('skips a mount that is not usable and never reads its folder', async () => {
    const readStatus = vi.fn(async () => ({ upstreamDistance: known(1, 1) }));

    const diverged = await readDivergedMounts({
      mounts: [mount('gone', { diskState: 'missing' }), mount('detached', { isAttached: false })],
      readStatus,
    });

    expect(diverged).toEqual([]);
    expect(readStatus).not.toHaveBeenCalled();
  });

  it('keeps the other mounts when one status read fails', async () => {
    const diverged = await readDivergedMounts({
      mounts: [mount('a'), mount('b')],
      readStatus: async ({ worktreePath }) => {
        if (worktreePath === '/work/a') {
          throw new Error('git status failed');
        }
        return { upstreamDistance: known(5, 2) };
      },
    });

    expect(diverged).toEqual([{ id: 'b', branch: 'ak/b', ahead: 5, behind: 2 }]);
  });

  it('reads nothing when the status has no distance', async () => {
    const diverged = await readDivergedMounts({
      mounts: [mount('a')],
      readStatus: async () => ({}),
    });

    expect(diverged).toEqual([]);
  });
});
