import { describe, expect, it, vi } from 'vitest';
import type { PickableMount } from '@goodboy/core/auto';
import type { GitDistance } from '@goodboy/types';
import { divergedLineOf } from './divergedLineOf';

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

describe('the diverged branches line of a delivery', () => {
  it('lists only a mount that is ahead and behind', async () => {
    const distances: Record<string, GitDistance> = {
      '/work/a': known(10, 3),
      '/work/b': known(2, 0),
      '/work/c': known(0, 4),
      '/work/d': { kind: 'unknown', reason: 'no-upstream' },
    };

    const line = await divergedLineOf({
      mounts: ['a', 'b', 'c', 'd'].map((id) => mount(id)),
      readStatus: async ({ worktreePath }) => ({ upstreamDistance: distances[worktreePath] }),
    });

    expect(line).toContain('a (branch ak/a, 10 ahead and 3 behind');
    expect(line).not.toContain('ak/b');
    expect(line).not.toContain('ak/c');
    expect(line).not.toContain('ak/d');
  });

  it('tells the Lead the user has Push over origin and that no agent can push it', async () => {
    const line = await divergedLineOf({
      mounts: [mount('a'), mount('b')],
      readStatus: async () => ({ upstreamDistance: known(2, 1) }),
    });

    expect(line).toContain('a (branch ak/a, 2 ahead and 1 behind');
    expect(line).toContain('b (branch ak/b, 2 ahead and 1 behind');
    expect(line).toContain('"Push over origin" under Next');
    expect(line).toContain('no agent can run it');
    expect(line).toContain('Do not plan or delegate that push');
  });

  it('says nothing when no mount is given and reads nothing', async () => {
    const readStatus = vi.fn(async () => ({ upstreamDistance: known(1, 1) }));

    expect(await divergedLineOf({ mounts: [], readStatus })).toBe('');
    expect(readStatus).not.toHaveBeenCalled();
  });

  it('keeps the other mounts when one status read fails', async () => {
    const line = await divergedLineOf({
      mounts: [mount('a'), mount('b')],
      readStatus: async ({ worktreePath }) => {
        if (worktreePath === '/work/a') {
          throw new Error('git status failed');
        }
        return { upstreamDistance: known(5, 2) };
      },
    });

    expect(line).toContain('b (branch ak/b, 5 ahead and 2 behind');
    expect(line).not.toContain('ak/a,');
  });

  it('reads nothing when the status has no distance', async () => {
    expect(await divergedLineOf({ mounts: [mount('a')], readStatus: async () => ({}) })).toBe('');
  });
});
