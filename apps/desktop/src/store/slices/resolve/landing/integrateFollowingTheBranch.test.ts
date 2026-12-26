// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type AgentId,
  type MountId,
  type ProjectId,
  type ResolveCandidate,
  type SessionId,
  type SessionProjectMount,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../storyHarness';
import { integrateFollowingTheBranch } from './integrateFollowingTheBranch';

const sessionId = brandId<SessionId>({ value: 'session' });
const mountId = brandId<MountId>({ value: 'mount-payments' });
const agentId = brandId<AgentId>({ value: 'agent-1' });
const worktreePath = '/repo/payments-api';
const MOUNT: SessionProjectMount = {
  mountId,
  sessionId,
  projectId: brandId<ProjectId>({ value: 'payments-api' }),
  mountName: 'payments-api',
  worktreePath: worktreePath,
  lastWorktreePath: worktreePath,
  repoRoot: '/repo/payments-api',
  branch: 'hl/retry-cap',
  baseBranch: null,
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
};
const WRITER = { sessionId, agentId, name: 'The Implementer' };

const candidate: ResolveCandidate = {
  id: 'candidate',
  sessionId,
  revision: 1,
  baseSha: 'base-sha',
  candidateSha: '90b1d57',
  worktreePath,
  mountTarget: null,
  state: 'ready',
  integratedSha: null,
  createdAt: 1,
  updatedAt: 1,
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type AgentParams = {
  readonly status: 'running' | 'completed';
};

const withAgent = ({ status }: AgentParams): void =>
  useAppStore.setState({
    sessionProjectMounts: {
      [sessionId]: [MOUNT],
    },
    sessionPhaseRuns: {
      [sessionId]: [
        {
          ...anAgent({
            id: agentId,
            sessionId,
            name: 'The Implementer',
            status,
            kind: 'implementer',
          }),
          mountId,
        },
      ],
    },
  });

const integrate = () =>
  integrateFollowingTheBranch({
    get: useAppStore.getState,
    sessionId,
    candidate,
    expectedHead: 'base-sha',
  });

const integrateCalls = () =>
  storySpies.tauriInvoke.mock.calls.filter(
    ([command]) => command === 'worktree_integrate_candidate',
  );

beforeEach(async () => {
  await resetStoryStore();
});

describe('applying a fix while an agent works in the folder', () => {
  it('refuses before git is asked and names the agent', async () => {
    withAgent({ status: 'running' });

    await expect(integrate()).rejects.toMatchObject({ writer: WRITER });

    expect(integrateCalls()).toEqual([]);
  });

  it('names the agent that started after the question, or in another window', async () => {
    withAgent({ status: 'completed' });
    storySpies.tauriInvoke.mockImplementation(async (command: unknown) => {
      if (command === 'worktree_writer_acquire') {
        return { path: worktreePath, holder: 'accept:candidate', token: '1', isGranted: true };
      }
      if (command === 'worktree_integrate_candidate') {
        throw { kind: 'folder_busy', message: agentId };
      }
      return null;
    });

    await expect(integrate()).rejects.toMatchObject({
      message: 'The Implementer works in this folder. Stop it or wait.',
      writer: WRITER,
    });

    expect(integrateCalls()).toHaveLength(1);
  });
});
