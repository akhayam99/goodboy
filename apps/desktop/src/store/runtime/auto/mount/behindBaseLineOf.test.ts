import { describe, expect, it } from 'vitest';
import type { PickableMount } from '@goodboy/core/auto';
import type { GitDistance } from '@goodboy/types';
import { behindBaseLineOf } from './behindBaseLineOf';

type MountParams = {
  readonly id: string;
};

const mountOf = ({ id }: MountParams): PickableMount => ({
  id,
  mountName: 'ledger-core',
  branch: `ak/${id}`,
  projectId: 'project-ledger-core',
  worktreePath: `/work/${id}`,
  revision: 1,
  isAttached: true,
  diskState: 'present',
});

const DISTANCES: Readonly<Record<string, GitDistance>> = {
  '/work/old': { kind: 'known', ahead: 0, behind: 32 },
  '/work/near': { kind: 'known', ahead: 4, behind: 3 },
  '/work/lost': { kind: 'unknown', reason: 'main-ref-unresolved' },
};

describe('the line of the branches that are behind their base', () => {
  it('names a branch that is far behind, before work is handed out there', async () => {
    const line = await behindBaseLineOf({
      mounts: ['old', 'near', 'lost', 'broken'].map((id) => mountOf({ id })),
      readStatus: async ({ worktreePath }) => {
        if (worktreePath === '/work/broken') {
          throw new Error('git status failed');
        }
        return { mainDistance: DISTANCES[worktreePath] };
      },
    });

    expect(line).toContain('old (branch ak/old, 32 commits)');
    expect(line).not.toMatch(/near|lost|broken/);
    expect(line).toContain('it starts from the newest base');
  });

  it('says nothing when every branch is close to its base', async () => {
    const line = await behindBaseLineOf({
      mounts: [mountOf({ id: 'near' })],
      readStatus: async ({ worktreePath }) => ({ mainDistance: DISTANCES[worktreePath] }),
    });

    expect(line).toBe('');
  });
});
