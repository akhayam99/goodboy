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
  BudgetRule,
  BudgetAlert,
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

  describe('budget', () => {
    it('loadBudgetRules replaces budgetRules', async () => {
      const store = useAppStore;
      const rule: BudgetRule = {
        id: 'r-1',
        provider: 'anthropic',
        period: 'monthly',
        capUsd: 50,
        alertThresholdPct: 0.8,
        extraTokensBudget: null,
        createdAt: NOW,
      };
      storySpies.invokeBudgetRuleList.mockResolvedValueOnce([rule]);
      await store.getState().loadBudgetRules();
      expect(store.getState().budgetRules).toEqual([rule]);
    });

    it('saveBudgetRule generates id+createdAt and calls upsert', async () => {
      const store = useAppStore;
      storySpies.invokeBudgetRuleList.mockResolvedValueOnce([]);
      await store.getState().saveBudgetRule({
        provider: 'anthropic',
        period: 'monthly',
        capUsd: 100,
        alertThresholdPct: 0.8,
        extraTokensBudget: null,
      });
      expect(storySpies.invokeBudgetRuleUpsert).toHaveBeenCalledTimes(1);
      const arg = storySpies.invokeBudgetRuleUpsert.mock.calls[0]?.[0] as BudgetRule;
      expect(arg.id).toBeDefined();
      expect(arg.createdAt).toBeDefined();
      expect(arg.provider).toBe('anthropic');
    });

    it('saveBudgetRule preserves identity when updating an existing rule', async () => {
      const store = useAppStore;
      const existing: BudgetRule = {
        id: 'rule-existing',
        provider: 'anthropic',
        period: 'monthly',
        capUsd: 50,
        alertThresholdPct: 0.8,
        extraTokensBudget: null,
        createdAt: NOW,
      };
      storySpies.invokeBudgetRuleList.mockResolvedValueOnce([{ ...existing, capUsd: 75 }]);

      await store.getState().saveBudgetRule({ ...existing, capUsd: 75 });

      expect(storySpies.invokeBudgetRuleUpsert).toHaveBeenCalledWith({ ...existing, capUsd: 75 });
      expect(storySpies.invokeBudgetRuleDelete).not.toHaveBeenCalled();
    });

    it('deleteBudgetRule filters by id in memory', async () => {
      const store = useAppStore;
      const ruleA: BudgetRule = {
        id: 'a',
        provider: 'anthropic',
        period: 'monthly',
        capUsd: 1,
        alertThresholdPct: 0.8,
        extraTokensBudget: null,
        createdAt: NOW,
      };
      const ruleB: BudgetRule = { ...ruleA, id: 'b' };
      store.setState({ budgetRules: [ruleA, ruleB] });
      await store.getState().deleteBudgetRule('a');
      expect(store.getState().budgetRules.map((r) => r.id)).toEqual(['b']);
    });

    it('loadSessionBudget caches the budget keyed by sessionId when DB returns non-null', async () => {
      const store = useAppStore;
      storySpies.invokeSessionBudgetGet.mockResolvedValueOnce({
        sessionId: SESSION_ID,
        softCapUsd: 25,
      });
      await store.getState().loadSessionBudget(SESSION_ID);
      expect(store.getState().sessionBudgets[SESSION_ID]?.softCapUsd).toBe(25);
    });

    it('setSessionBudget writes through and caches the SessionBudget', async () => {
      const store = useAppStore;
      await store.getState().setSessionBudget(SESSION_ID, 42, 'warn');
      expect(storySpies.invokeSessionBudgetSet).toHaveBeenCalledWith(SESSION_ID, 42, 'warn');
      expect(store.getState().sessionBudgets[SESSION_ID]).toEqual({
        sessionId: SESSION_ID,
        softCapUsd: 42,
        onExceed: 'warn',
        warnRatio: 0.8,
      });
    });

    it('setSessionBudget keeps what the backend answered, warn ratio included', async () => {
      const store = useAppStore;
      storySpies.invokeSessionBudgetSet.mockResolvedValueOnce({
        sessionId: SESSION_ID,
        softCapUsd: 42,
        onExceed: 'warn',
        warnRatio: 0.75,
      });
      await store.getState().setSessionBudget(SESSION_ID, 42, 'warn');
      expect(store.getState().sessionBudgets[SESSION_ID]?.warnRatio).toBe(0.75);
    });

    it('setSessionBudget leaves the old limit in place when the write fails', async () => {
      const store = useAppStore;
      await store.getState().setSessionBudget(SESSION_ID, 42, 'warn');
      storySpies.invokeSessionBudgetSet.mockRejectedValueOnce(new Error('disk full'));
      await expect(store.getState().setSessionBudget(SESSION_ID, 99, 'pause')).rejects.toThrow(
        'disk full',
      );
      expect(store.getState().sessionBudgets[SESSION_ID]?.softCapUsd).toBe(42);
    });

    it('a raised session limit drops the alert that paused its runs', async () => {
      const store = useAppStore;
      store.setState({
        budgetAlerts: [
          {
            id: 'a1',
            kind: 'session-exceeded',
            sessionId: SESSION_ID,
            currentUsd: 43,
            capUsd: 42,
            createdAt: NOW,
          },
        ],
      });
      storySpies.invokeBudgetAlertsList.mockResolvedValueOnce([]);

      await store.getState().setSessionBudget(SESSION_ID, 80);

      expect(store.getState().budgetAlerts).toEqual([]);
    });

    it('a session limit that was saved stays saved when its alerts cannot be read', async () => {
      const store = useAppStore;
      storySpies.invokeBudgetAlertsList.mockRejectedValueOnce(new Error('disk full'));

      await store.getState().setSessionBudget(SESSION_ID, 80);

      expect(store.getState().sessionBudgets[SESSION_ID]?.softCapUsd).toBe(80);
    });

    it('a provider limit that was raised or removed reads its alerts again', async () => {
      const store = useAppStore;
      const alert: BudgetAlert = {
        id: 'a1',
        kind: 'provider-exceeded',
        provider: 'openai',
        currentUsd: 12,
        capUsd: 10,
        createdAt: NOW,
      };
      storySpies.invokeBudgetAlertsList.mockResolvedValue([]);
      store.setState({ budgetAlerts: [alert] });
      await store.getState().saveBudgetRule({
        provider: 'openai',
        period: 'monthly',
        capUsd: 50,
        alertThresholdPct: 80,
        extraTokensBudget: null,
      });
      expect(store.getState().budgetAlerts).toEqual([]);

      store.setState({ budgetAlerts: [alert] });
      await store.getState().deleteBudgetRule('rule-1');
      expect(store.getState().budgetAlerts).toEqual([]);
    });

    it('clearSessionBudget drops the limit and its open alerts', async () => {
      const store = useAppStore;
      await store.getState().setSessionBudget(SESSION_ID, 42);
      store.setState({
        budgetAlerts: [
          {
            id: 'a1',
            kind: 'session-exceeded',
            sessionId: SESSION_ID,
            currentUsd: 43,
            capUsd: 42,
            createdAt: NOW,
          },
        ],
      });

      await store.getState().clearSessionBudget(SESSION_ID);

      expect(storySpies.invokeSessionBudgetClear).toHaveBeenCalledWith(SESSION_ID);
      expect(store.getState().sessionBudgets[SESSION_ID]).toBeUndefined();
      expect(store.getState().budgetAlerts).toEqual([]);
    });

    it('dismissBudgetAlert stamps dismissedAt on the matching alert', async () => {
      const store = useAppStore;
      const alertA: BudgetAlert = {
        id: 'a1',
        kind: 'provider-threshold',
        currentUsd: 1,
        capUsd: 10,
        createdAt: NOW,
      };
      const alertB: BudgetAlert = { ...alertA, id: 'a2' };
      store.setState({ budgetAlerts: [alertA, alertB] });
      await store.getState().dismissBudgetAlert('a1');
      const updated = store.getState().budgetAlerts.find((a) => a.id === 'a1');
      expect(updated?.dismissedAt).toBeDefined();
    });
  });
});
