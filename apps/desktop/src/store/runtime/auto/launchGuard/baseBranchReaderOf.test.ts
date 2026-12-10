// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type MountId,
  type ProjectId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { aProject } from '@goodboy/types/testing';
import type { AppStore } from '../../../store';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../storyHarness';
import { baseBranchReaderOf } from './baseBranchReaderOf';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const PROJECT_ID = brandId<ProjectId>({ value: 'project-ledger-core' });
const WORKTREE = '/work/harborline/ledger-core';
const PARAMS = { sessionId: SESSION_ID, worktreePath: WORKTREE };

let useAppStore: StoryStore;

type StateParams = {
  readonly baseBranch: string | null;
};

const stateOf = ({ baseBranch }: StateParams): AppStore =>
  Object.assign({}, useAppStore.getInitialState(), {
    projects: [
      aProject({
        id: PROJECT_ID,
        workspaceId: brandId<WorkspaceId>({ value: 'workspace-harborline' }),
        name: 'ledger-core',
      }),
    ],
    sessionProjectMounts: {
      [SESSION_ID]: [
        {
          mountId: brandId<MountId>({ value: 'mount-ledger-core' }),
          sessionId: SESSION_ID,
          projectId: PROJECT_ID,
          mountName: 'ledger-core',
          worktreePath: WORKTREE,
          branch: 'ak/ledger-export',
          baseBranch,
          isAttached: true,
          diskState: 'present',
        },
      ],
    },
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

describe('the base branch a push is compared with', () => {
  it('is the one chosen for the mount, without asking the repository', async () => {
    const defaultBranchOf = vi.fn(async () => 'main');
    const baseBranchOf = baseBranchReaderOf({
      getState: () => stateOf({ baseBranch: 'release' }),
      defaultBranchOf,
    });

    expect(await baseBranchOf(PARAMS)).toBe('release');
    expect(defaultBranchOf).not.toHaveBeenCalled();
  });

  it.each([null, ''])(
    'is the default branch of the repository when the mount holds %j',
    async (baseBranch) => {
      const defaultBranchOf = vi.fn(async () => 'main');
      const baseBranchOf = baseBranchReaderOf({
        getState: () => stateOf({ baseBranch }),
        defaultBranchOf,
      });

      expect(await baseBranchOf(PARAMS)).toBe('main');
      expect(defaultBranchOf).toHaveBeenCalledWith({ repoPath: WORKTREE });
    },
  );

  it('stays unknown when the repository names no default either', async () => {
    const baseBranchOf = baseBranchReaderOf({
      getState: () => stateOf({ baseBranch: null }),
      defaultBranchOf: async () => null,
    });

    expect(await baseBranchOf(PARAMS)).toBeNull();
  });
});
