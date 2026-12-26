// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../storyHarness';
import type {
  Agent,
  AgentId,
  DiffComment,
  IsoDateTime,
  PlanId,
  PlanWithCount,
  ProviderRunId,
  Session,
  SessionId,
  Workspace,
  WorkspaceId,
} from '@goodboy/types';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);
vi.mock('../../../features/onboarding/onboardingSettings', async () =>
  (await import('../../storyHarness')).onboardingStoreModuleMock(),
);
vi.mock('../../../features/chat/turn', async () =>
  (await import('../../storyHarness')).turnModuleMock(),
);
vi.mock('../../../features/permissions/permissions', async () =>
  (await import('../../storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../features/providers/providers', async () =>
  (await import('../../storyHarness')).providersModuleMock(),
);
vi.mock('../../../features/providers/routing', async () =>
  (await import('../../storyHarness')).routingModuleMock(),
);
vi.mock('../../../features/budget/budget', async () =>
  (await import('../../storyHarness')).budgetModuleMock(),
);
vi.mock('../../../features/workflows/workflows', async () =>
  (await import('../../storyHarness')).workflowsModuleMock(),
);
vi.mock('../../../features/worktree/worktree', async () =>
  (await import('../../storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../shared/lib/repo', async () =>
  (await import('../../storyHarness')).repoModuleMock(),
);
vi.mock('../../../shared/lib/editor', async () =>
  (await import('../../storyHarness')).editorModuleMock(),
);
vi.mock('../../../features/plans/plans', async () =>
  (await import('../../storyHarness')).plansModuleMock(),
);
vi.mock('../../../features/integrations/linear/client', async () =>
  (await import('../../storyHarness')).linearClientModuleMock(),
);
vi.mock('../../../features/integrations/github/github', async () =>
  (await import('../../storyHarness')).githubModuleMock(),
);
vi.mock('@goodboy/core/workflows', async (importOriginal) =>
  (await import('../../storyHarness')).coreWorkflowsModuleMock({ importOriginal }),
);
vi.mock('@goodboy/core/github', async (importOriginal) =>
  (await import('../../storyHarness')).coreGithubModuleMock({ importOriginal }),
);
vi.mock('../../../features/scripts/scripts', async () =>
  (await import('../../storyHarness')).scriptsModuleMock(),
);
vi.mock('../../../features/terminal/terminal', async () =>
  (await import('../../storyHarness')).terminalModuleMock(),
);
vi.mock('../../../features/settings/config-export', async () =>
  (await import('../../storyHarness')).configExportModuleMock(),
);

const WS_ID = 'workspace-1' as WorkspaceId;
const WS_ID_2 = 'workspace-2' as WorkspaceId;
const SESSION_ID = 'session-1' as SessionId;
const SESSION_ID_2 = 'session-2' as SessionId;
const AGENT_ID = 'agent-1' as AgentId;
const AGENT_ID_2 = 'agent-2' as AgentId;
const RUN_ID = 'run-1' as ProviderRunId;
const PLAN_ID = 'plan-1' as PlanId;
const NOW = '2026-05-28T00:00:00.000Z' as IsoDateTime;

function buildWorkspace(overrides: Partial<Workspace> = {}): Workspace {
  return {
    id: WS_ID,
    name: 'ws',
    slug: 'ws',
    overrides: {
      defaultProviderId: null,
      defaultBranchPrefix: null,
      defaultVerbosity: null,
      providerBindings: null,
      taskModels: null,
      roleModels: null,
      parallelAgents: null,
      providerPool: null,
      attributionFooter: null,
      replyVoice: null,
      replyStyleNote: null,
      replyTemplateFixed: null,
      replyTemplateNoChange: null,
      resolveOnGithub: null,
      resolveCommitStyle: null,
      afterMerge: null,
      defaultBranchTemplate: null,
    },
    createdAt: NOW,
    updatedAt: NOW,
    lastAccessedAt: NOW,
    ...overrides,
  };
}

function buildSession(overrides: Partial<Session> = {}): Session {
  return {
    id: SESSION_ID,
    workspaceId: WS_ID,
    goal: 'do a thing',
    state: { kind: 'idle', lastActivityAt: NOW },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: false },
    permissionMode: 'bypassPermissions',
    autoRun: false,
    titleUserEdited: false,
    workflowRuns: [],
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function buildAgent(overrides: Partial<Agent> & Pick<Agent, 'id'>): Agent {
  return {
    sessionId: SESSION_ID,
    ordinal: 0,
    name: 'agent 1',
    status: 'pending',
    ...overrides,
  };
}

function buildPlan(overrides: Partial<PlanWithCount> = {}): PlanWithCount {
  return {
    id: PLAN_ID,
    sessionId: SESSION_ID,
    agentId: AGENT_ID,
    title: 't',
    bodyMd: 'b',
    status: 'active',
    consumptionCount: 0,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

describe('store contract', () => {
  beforeEach(async () => {
    await resetStoryStore();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('diff-comments', () => {
    it('loadDiffComments caches the per-session list', async () => {
      const store = useAppStore;
      const dc = { id: 'd1', sessionId: SESSION_ID, filePath: 'x' } as DiffComment;
      storySpies.listDiffCommentsForSession.mockResolvedValueOnce([dc]);
      await store.getState().loadDiffComments(SESSION_ID);
      expect(store.getState().diffComments[SESSION_ID]).toEqual([dc]);
    });

    it('loadDiffComments short-circuits when cache is already filled', async () => {
      const store = useAppStore;
      const seeded = [{ id: 'seeded' } as DiffComment];
      store.setState({ diffComments: { [SESSION_ID]: seeded } });
      await store.getState().loadDiffComments(SESSION_ID);
      expect(storySpies.listDiffCommentsForSession).not.toHaveBeenCalled();
      expect(store.getState().diffComments[SESSION_ID]).toBe(seeded);
    });

    it('addDiffComment writes through then refreshes', async () => {
      const store = useAppStore;
      storySpies.listDiffCommentsForSession.mockResolvedValue([{ id: 'fresh' } as DiffComment]);
      await store.getState().addDiffComment(SESSION_ID, 'file.ts', 'lgtm');
      expect(storySpies.insertDiffComment).toHaveBeenCalled();
      expect(store.getState().diffComments[SESSION_ID]?.[0]?.id).toBe('fresh');
    });

    it('addDiffComment is done once the comment is saved, also when the list read fails', async () => {
      const store = useAppStore;
      const reportError = vi.fn(async () => undefined);
      const restore = store.getState().reportError;
      store.setState({ reportError });
      storySpies.listDiffCommentsForSession.mockRejectedValueOnce(new Error('disk is busy'));

      await store.getState().addDiffComment(SESSION_ID, 'file.ts', 'lgtm');

      expect(storySpies.insertDiffComment).toHaveBeenCalledTimes(1);
      expect(reportError).toHaveBeenCalledTimes(1);
      store.setState({ reportError: restore });
    });

    it('addDiffComment rejects when the comment was not saved', async () => {
      storySpies.insertDiffComment.mockRejectedValueOnce(new Error('disk is full'));

      await expect(
        useAppStore.getState().addDiffComment(SESSION_ID, 'file.ts', 'lgtm'),
      ).rejects.toThrow('disk is full');
    });

    it('deleteDiffComment writes through then refreshes', async () => {
      const store = useAppStore;
      storySpies.listDiffCommentsForSession.mockResolvedValueOnce([]);
      await store.getState().deleteDiffComment(SESSION_ID, 'd1');
      expect(storySpies.deleteDiffComment).toHaveBeenCalledWith(expect.anything(), 'd1');
    });
  });
});
