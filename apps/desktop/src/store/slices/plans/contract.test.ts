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
  AgentId,
  IsoDateTime,
  PlanConsumption,
  PlanConsumptionId,
  PlanId,
  PlanWithCount,
  SessionId,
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

const SESSION_ID = 'session-1' as SessionId;
const AGENT_ID = 'agent-1' as AgentId;
const PLAN_ID = 'plan-1' as PlanId;
const NOW = '2026-05-28T00:00:00.000Z' as IsoDateTime;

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

  describe('plans', () => {
    it('loadSessionPlans fills sessionPlans[sid] from DB', async () => {
      const store = useAppStore;
      storySpies.listPlansForSession.mockResolvedValueOnce([buildPlan()]);
      await store.getState().loadSessionPlans(SESSION_ID);
      expect(store.getState().sessionPlans[SESSION_ID]).toHaveLength(1);
    });

    it('setPlanStatus persists and refreshes the plans cache', async () => {
      const store = useAppStore;
      storySpies.listPlansForSession.mockResolvedValueOnce([buildPlan({ status: 'discarded' })]);
      await store.getState().setPlanStatus(SESSION_ID, PLAN_ID, 'discarded');
      expect(storySpies.setPlanStatus).toHaveBeenCalledWith(PLAN_ID, 'discarded');
      expect(store.getState().sessionPlans[SESSION_ID]?.[0]?.status).toBe('discarded');
    });

    it('loadConsumptionsForPlan caches results keyed by planId', async () => {
      const store = useAppStore;
      const fakeCon = {
        id: 'c-1' as PlanConsumptionId,
        planId: PLAN_ID,
        agentId: AGENT_ID,
        consumedAt: NOW,
      } as PlanConsumption;
      storySpies.listConsumptionsForPlan.mockResolvedValueOnce([fakeCon]);
      await store.getState().loadConsumptionsForPlan(PLAN_ID);
      expect(store.getState().planConsumptions[PLAN_ID]).toEqual([fakeCon]);
    });
  });
});
