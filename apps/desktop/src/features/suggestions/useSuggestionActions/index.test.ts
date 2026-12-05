import { beforeEach, describe, expect, it, vi } from 'vitest';
import { agentPlace, branchPlace, sessionPlace } from '../../../store/slices/navigation/place';
import { renderHook } from '@testing-library/react';
import type {
  Agent,
  AgentId,
  MountId,
  OpenQuestionId,
  PlanId,
  ProjectId,
  Session,
  SessionEventId,
  SessionId,
  StepId,
  WorkflowId,
  WorkflowRunId,
} from '@goodboy/types';
import type { RunPlanResult } from '../../../store/slices/plans/types';
import type { BranchPushResult } from '../../../store/slices/github/branchPushResult';
import {
  SUGGESTION_KINDS,
  type ScribeRequestState,
  type SessionSuggestion,
  type SuggestionKind,
} from '../types';
import { brandId, type PrSeriesId } from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import { aTrackerMove } from '../../../store/slices/tracker-moves/testing/aTrackerMove';

const { storeState, spies, fixable } = vi.hoisted(() => {
  const noRebaseAllRuns: Record<string, { readonly phase: string } | undefined> = {};
  const ensureProjectMounted = vi.fn(async () => undefined);
  const recordSessionEvent = vi.fn(async () => undefined);
  const setSessionActiveProject = vi.fn(async () => undefined);
  const emitNotification = vi.fn(async () => undefined);
  const reportError = vi.fn(async (_params: unknown) => undefined);
  const spawnAgent = vi.fn(
    async (
      sessionId: string,
      args: { readonly sourceThreadIds?: ReadonlyArray<string>; readonly kindOverride?: string },
    ) => {
      void sessionId;
      void args;
      return 'agent-resolver';
    },
  );
  const navigate = vi.fn();
  const rebaseRun = vi.fn(async () => undefined);
  const runPlan = vi.fn<() => Promise<RunPlanResult>>();
  const showToast = vi.fn();
  const pushBranch = vi.fn(async (): Promise<BranchPushResult> => ({ ok: true }));
  const openRewriteHistory = vi.fn();
  const createPrForSession = vi.fn(async () => undefined);
  const requestScribe = vi.fn(async (_params: unknown) => 'scribe-key');
  const openScribePullRequest = vi.fn(async (_params: unknown) => undefined);
  const stopScribe = vi.fn(async (_params: unknown) => undefined);
  const resolveMountCleanup = vi.fn(async () => undefined);
  const removeMountWorktree = vi.fn(
    async (_params: unknown): Promise<{ kind: string; reason: string | null }> => ({
      kind: 'removed',
      reason: null,
    }),
  );
  const sendAgentMessage = vi.fn(
    async (_params: unknown): Promise<{ isDelivered: boolean; failure: string | null }> => ({
      isDelivered: true,
      failure: null,
    }),
  );
  const mergeSeriesInOrder = vi.fn(async (_params: unknown) => ({ kind: 'gone' }));
  const moveTrackerItem = vi.fn(async (_params: unknown) => ({ kind: 'gone' }));
  const undoTrackerMove = vi.fn(async (_params: unknown) => undefined);
  const attachWorkflowToSession = vi.fn(async () => undefined);
  const resumeStoppedAgents = vi.fn(async (_params: unknown) => 2);
  const archiveSessions = vi.fn(
    async (
      _params: unknown,
    ): Promise<{ archived: ReadonlyArray<unknown>; failed: ReadonlyArray<unknown> }> => ({
      archived: [],
      failed: [],
    }),
  );
  const bulkArchiveTask = vi.fn(async () => ({ succeeded: [] }));
  const bulkUnarchiveTask = vi.fn(async () => ({ succeeded: [] }));
  const requestReviewLaunch = vi.fn();
  const openMountTerminal = vi.fn();
  const readWorktreeStatus = vi.fn(async (_params: unknown) => null);
  const phaseRuns: Record<string, ReadonlyArray<unknown>> = {};
  const record = <T>(): Record<string, T> => ({});
  const list = <T>(): ReadonlyArray<T> => [];
  const shared = {
    ensureProjectMounted,
    recordSessionEvent,
    setSessionActiveProject,
    emitNotification,
    reportError,
    spawnAgent,
    navigate,
    openStudio: vi.fn(),
    runPlan,
    pushBranch,
    openRewriteHistory,
    createPrForSession,
    requestScribe,
    openScribePullRequest,
    stopScribe,
    resolveMountCleanup,
    removeMountWorktree,
    sendAgentMessage,
    mergeSeriesInOrder,
    moveTrackerItem,
    undoTrackerMove,
    attachWorkflowToSession,
    resumeStoppedAgents,
    openMountTerminal,
    requestReviewLaunch,
  };
  return {
    fixable: { ids: list<string>() },
    spies: {
      ...shared,
      readWorktreeStatus,
      advanceAgent: vi.fn(async () => undefined),
      rebaseRun,
      archiveSessions,
      showToast,
      worktreeStatuses: vi.fn(() => new Map<string, unknown>()),
      useRebaseBranch: vi.fn((_params: unknown) => ({
        canRebase: false,
        isRunning: false,
        error: null,
        run: rebaseRun,
      })),
    },
    storeState: {
      ...shared,
      sessionProjectMounts: record<ReadonlyArray<unknown>>(),
      rebaseAllRuns: noRebaseAllRuns,
      sessionPhaseRuns: phaseRuns,
      mountGithub: record<unknown>(),
      mountRequests: record<unknown>(),
      mountCleanupProposals: record<ReadonlyArray<unknown>>(),
      projects: list<unknown>(),
      artifactComments: record<ReadonlyArray<unknown>>(),
      bulkArchiveTask,
      bulkUnarchiveTask,
      requestOpenQuestionScroll: vi.fn(),
      requestQuestionFocus: vi.fn(),
      sessionOpenQuestions: record<ReadonlyArray<unknown>>(),
      currentSessionId: 'session-elsewhere',
      activeLens: record<string>(),
      branchTab: record<string>(),
      branchThreadId: record<string | null>(),
    },
  };
});

vi.mock('../../../store', async () => {
  const useAppStore = Object.assign(
    <T>(selector: (state: typeof storeState) => T) => selector(storeState),
    { getState: () => storeState },
  );
  return {
    ...(await import('../../../store/slices/navigation/place')),
    EMPTY_ARRAY: Object.freeze([]),
    useAppStore,
  };
});
const continueWithRole = vi.hoisted(() =>
  vi.fn(async (_params: unknown) => ({ kind: 'message', agentId: 'agent-auto' })),
);
vi.mock('../../session/startRun/continueWithRole', () => ({ continueWithRole }));
vi.mock('../../../shared/hooks/useKindRouting', () => ({
  useKindRouting: () => ({ provider: 'anthropic', model: 'claude', effort: 'medium' }),
}));
vi.mock('../../../shared/components/Toast/useShowToast', () => ({
  useShowToast: () => spies.showToast,
}));
vi.mock('../../session/hooks/useWorktreeStatuses', () => ({
  useWorktreeStatuses: spies.worktreeStatuses,
}));
vi.mock('../../session/hooks/useRebaseBranch', () => ({
  REBASE_FAILURE_TITLE: "Couldn't rebase the branch",
  useRebaseBranch: spies.useRebaseBranch,
}));
vi.mock('../../workflows/useAdvanceWorkflowAgent', () => ({
  useAdvanceWorkflowAgent: () => spies.advanceAgent,
}));
vi.mock('../../resolve/useFixableThreadIds', () => ({
  useFixableThreadIds: () => fixable.ids,
}));
vi.mock('../../worktree/worktree', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../worktree/worktree')>()),
  worktreeStatus: spies.readWorktreeStatus,
}));
vi.mock('../../session/contextWindowFor', () => ({ contextWindowFor: () => null }));
vi.mock('../../session/sessionArchive', () => ({ archiveSessions: spies.archiveSessions }));

import { resetWorktreeStatusCache } from '../../../store/runtime/worktreeStatuses/cache';
import { HISTORY_FOCUS_BASE_EVENT, diffEventName } from '../../actions/kinds/diff';
import { beginCancellable } from '../../../shared/lib/processCancel/beginCancellable';
import { everySuggestionKind } from './testing/everySuggestionKind';
import { useSuggestionActions } from './index';

const SESSION_ID = brandId<SessionId>({ value: 'session-1' });
const RUN_ID = brandId<WorkflowRunId>({ value: 'run-1' });
const STEP_ID = brandId<StepId>({ value: 'step-1' });
const WEB_ID = brandId<ProjectId>({ value: 'project-web' });
const WEB_MOUNT_ID = brandId<MountId>({ value: 'mount-web' });
const WEB_SECOND_MOUNT_ID = brandId<MountId>({ value: 'mount-web-second' });
const AGENT_ID = brandId<AgentId>({ value: 'agent-1' });

const SESSION = aSession({ id: SESSION_ID, goal: 'Ship the thing' });

const PENDING_AGENT = anAgent({
  id: AGENT_ID,
  sessionId: SESSION_ID,
  workflowRunId: RUN_ID,
  stepId: STEP_ID,
});

const onSelectQuestions = vi.fn();

spies.runPlan.mockResolvedValue({ kind: 'started', agentId: AGENT_ID, scope: 'workflow' });

const actionsFor = ({ suggestion }: { readonly suggestion: SessionSuggestion }) => {
  const { result } = renderHook(() =>
    useSuggestionActions({ session: SESSION, agents: [PENDING_AGENT], onSelectQuestions }),
  );
  return result.current({ suggestion });
};

const suggestionBase = {
  sessionId: SESSION_ID,
  priority: 0,
  title: 'Do it',
  band: 1 as const,
  fingerprint: 'test-fingerprint',
  targetKey: null,
};

const SERIES_ID = brandId<PrSeriesId>({ value: 'series-ledger-rounding' });

beforeEach(() => {
  fixable.ids = [];
  resetWorktreeStatusCache();
  storeState.sessionProjectMounts = {};
  storeState.mountGithub = {};
  storeState.mountRequests = {};
  storeState.projects = [];
  storeState.sessionOpenQuestions = {};
  spies.worktreeStatuses.mockReturnValue(new Map());
  onSelectQuestions.mockReset();
  for (const spy of Object.values(spies)) {
    spy.mockClear();
  }
  spies.useRebaseBranch.mockImplementation(() => ({
    canRebase: false,
    isRunning: false,
    error: null,
    run: spies.rebaseRun,
  }));
});

describe('useSuggestionActions', () => {
  it('advances the pending step behind a workflow suggestion', () => {
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'workflow-next-step:run-1',
        kind: 'workflow-next-step',
        payload: { runId: RUN_ID, stepId: STEP_ID },
      },
    });

    expect(actions.primary?.label).toBe('Continue');
    actions.primary?.run();

    expect(spies.advanceAgent).toHaveBeenCalledWith({ agent: PENDING_AGENT });
  });

  it('opens the fix panel with every fixable comment of the source and starts no agent', async () => {
    fixable.ids = ['gitlab:d-1', 'gitlab:d-2', 'thread-3'];

    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'resolve-threads:session-1',
        kind: 'resolve-threads',
        payload: { eligibleThreadCount: 3 },
      },
    });

    expect(actions.primary?.label).toBe('Fix');
    await actions.primary?.run();

    expect(spies.requestReviewLaunch).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      threadIds: ['gitlab:d-1', 'gitlab:d-2', 'thread-3'],
    });
    expect(spies.navigate).toHaveBeenCalledWith({
      to: branchPlace({ sessionId: SESSION_ID, tab: 'comments', threadId: 'gitlab:d-1' }),
    });
    expect(spies.spawnAgent).not.toHaveBeenCalled();
  });

  it('opens nothing when no comment is fixable any more', async () => {
    fixable.ids = [];

    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'resolve-threads:session-1',
        kind: 'resolve-threads',
        payload: { eligibleThreadCount: 1 },
      },
    });
    await actions.primary?.run();

    expect(spies.requestReviewLaunch).not.toHaveBeenCalled();
  });

  it('opens the Commits page of the mount the suggestion names and focuses the base row', async () => {
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'rebase-project:session-1',
        kind: 'rebase-project',
        payload: {
          targets: [
            {
              id: 'mount:mount-web',
              mountId: WEB_MOUNT_ID,
              projectId: WEB_ID,
              projectName: 'web',
              branch: 'feature/web',
              worktreePath: '/tmp/web',
              baseBranch: 'main',
              behind: 2,
              dirtyCount: 0,
            },
          ],
        },
      },
    });

    const focused = vi.fn();
    const eventName = diffEventName({ name: HISTORY_FOCUS_BASE_EVENT, sessionId: SESSION_ID });
    window.addEventListener(eventName, focused);
    expect(actions.primary?.label).toBe('Open rebase');
    expect(actions.primary?.isDisabled).toBe(false);
    actions.primary?.run();

    await vi.waitFor(() =>
      expect(spies.openRewriteHistory).toHaveBeenCalledWith(SESSION_ID, '/tmp/web'),
    );
    await vi.waitFor(() => expect(focused).toHaveBeenCalledTimes(1));
    window.removeEventListener(eventName, focused);
    expect(spies.rebaseRun).not.toHaveBeenCalled();
    expect(spies.setSessionActiveProject).not.toHaveBeenCalled();
  });

  it('marks the rebase action busy while a rebase runs', () => {
    spies.useRebaseBranch.mockImplementation(() => ({
      canRebase: false,
      isRunning: true,
      error: null,
      run: spies.rebaseRun,
    }));
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'rebase-project:session-1',
        kind: 'rebase-project',
        payload: {
          targets: [
            {
              id: 'mount:mount-web',
              mountId: WEB_MOUNT_ID,
              projectId: WEB_ID,
              projectName: 'web',
              branch: 'feature/web',
              worktreePath: '/tmp/web',
              baseBranch: 'main',
              behind: 2,
              dirtyCount: 0,
            },
          ],
        },
      },
    });

    expect(actions.primary?.label).toBe('Rebasing');
    expect(actions.primary?.isBusy).toBe(true);
  });

  it('opens the branch picker for two or more behind branches instead of only the first', async () => {
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'rebase-project:session-1',
        kind: 'rebase-project',
        payload: {
          targets: [
            {
              id: 'mount:mount-web',
              mountId: WEB_MOUNT_ID,
              projectId: WEB_ID,
              projectName: 'web',
              branch: 'feature/web-first',
              worktreePath: '/tmp/web-first',
              baseBranch: 'main',
              behind: 7,
              dirtyCount: 0,
            },
            {
              id: 'mount:mount-web-second',
              mountId: WEB_SECOND_MOUNT_ID,
              projectId: WEB_ID,
              projectName: 'web',
              branch: 'feature/web-second',
              worktreePath: '/tmp/web-second',
              baseBranch: 'main',
              behind: 3,
              dirtyCount: 0,
            },
          ],
        },
      },
    });

    expect(actions.primary?.shouldOpenPicker).toBe(true);
    expect(actions.primary?.shortLabel).toBe('Rebase');
    await actions.primary?.run();

    expect(spies.openRewriteHistory).not.toHaveBeenCalled();
    expect(spies.rebaseRun).not.toHaveBeenCalled();
    expect(spies.setSessionActiveProject).not.toHaveBeenCalled();
  });

  it('marks the picker primary busy while a rebase of several branches runs', () => {
    storeState.rebaseAllRuns = { [SESSION_ID]: { phase: 'running' } };
    const target = {
      id: 'mount:mount-web',
      mountId: WEB_MOUNT_ID,
      projectId: WEB_ID,
      projectName: 'web',
      branch: 'feature/web-first',
      worktreePath: '/tmp/web-first',
      baseBranch: 'main',
      behind: 7,
      dirtyCount: 0,
    };
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'rebase-project:session-1',
        kind: 'rebase-project',
        payload: {
          targets: [target, { ...target, id: 'mount:second', mountId: WEB_SECOND_MOUNT_ID }],
        },
      },
    });

    expect(actions.primary?.label).toBe('Rebasing');
    expect(actions.primary?.isDisabled).toBe(true);
    storeState.rebaseAllRuns = {};
  });

  it('ignores completed mounts when polling and choosing the behind status', () => {
    const completedStatus = {
      branch: 'feature/web-merged',
      mainDistance: { kind: 'known', ahead: 0, behind: 9 },
      upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
    };
    const activeStatus = {
      branch: 'feature/web-open',
      mainDistance: { kind: 'known', ahead: 0, behind: 2 },
      upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
    };
    storeState.sessionProjectMounts = {
      [SESSION_ID]: [
        {
          mountId: WEB_MOUNT_ID,
          projectId: WEB_ID,
          mountName: 'web merged',
          worktreePath: '/tmp/web-merged',
          branch: 'feature/web-merged',
        },
        {
          mountId: WEB_SECOND_MOUNT_ID,
          projectId: WEB_ID,
          mountName: 'web open',
          worktreePath: '/tmp/web-open',
          branch: 'feature/web-open',
        },
      ],
    };
    storeState.projects = [{ id: WEB_ID, baseBranch: 'main' }];
    storeState.mountGithub = {
      [WEB_MOUNT_ID]: {
        pr: {
          number: 12,
          state: 'merged',
          title: 'Merged request',
          url: 'https://github.com/acme/web/pull/12',
          isDraft: false,
        },
      },
    };
    spies.worktreeStatuses.mockReturnValue(
      new Map([
        ['/tmp/web-merged', completedStatus],
        ['/tmp/web-open', activeStatus],
      ]),
    );

    actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'workflow-next-step:run-1',
        kind: 'workflow-next-step',
        payload: { runId: RUN_ID, stepId: STEP_ID },
      },
    });

    expect(spies.worktreeStatuses).toHaveBeenLastCalledWith({
      targets: [{ worktreePath: '/tmp/web-open', baseBranch: 'main' }],
    });
    expect(spies.useRebaseBranch).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: activeStatus }),
    );
  });

  it('starts the implementer with the plan behind a plan-ready suggestion, then announces it', async () => {
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'plan-ready:plan-1',
        kind: 'plan-ready',
        payload: { planId: brandId<PlanId>({ value: 'plan-1' }) },
      },
    });

    expect(actions.primary?.label).toBe('Start implementer');
    actions.primary?.run();

    await vi.waitFor(() => expect(spies.runPlan).toHaveBeenCalledWith(SESSION_ID, 'plan-1'));
    await vi.waitFor(() => expect(spies.showToast).toHaveBeenCalledOnce());
    expect(spies.showToast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Implementer started',
        message: 'An agent is running this plan. You can keep working.',
      }),
    );
  });

  it('asks before starting the implementer only while a comment on the plan is unsent', () => {
    const suggestion: SessionSuggestion = {
      ...suggestionBase,
      id: 'plan-ready:plan-1',
      kind: 'plan-ready',
      payload: { planId: brandId<PlanId>({ value: 'plan-1' }) },
    };
    const clean = actionsFor({ suggestion }).primary;
    storeState.artifactComments = { [SESSION_ID]: [{ artifactId: 'plan-1', status: 'draft' }] };
    const unsent = actionsFor({ suggestion }).primary;
    storeState.artifactComments = {};

    expect(clean?.confirm).toBeUndefined();
    expect(unsent?.confirm?.title).toBe('Run without your comment?');
  });

  it('says why when the plan cannot run, with a link to the run, instead of announcing a start', async () => {
    spies.runPlan.mockResolvedValueOnce({
      kind: 'refused',
      reason: 'The next step (Review) does not run plans',
      workflowRunId: brandId<WorkflowRunId>({ value: 'run-1' }),
    });
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'plan-ready:plan-1',
        kind: 'plan-ready',
        payload: { planId: brandId<PlanId>({ value: 'plan-1' }) },
      },
    });

    actions.primary?.run();

    await vi.waitFor(() => expect(spies.showToast).toHaveBeenCalledOnce());
    const [toast] = spies.showToast.mock.calls[0] ?? [];
    expect(toast).toMatchObject({
      title: 'Plan not started',
      message: 'The next step (Review) does not run plans',
      action: { label: 'Follow' },
    });
    expect(spies.showToast).not.toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Implementer started' }),
    );
  });

  it('stays quiet when a gate already told the owner why the plan did not start', async () => {
    spies.runPlan.mockResolvedValueOnce({ kind: 'refused', reason: null, workflowRunId: null });
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'plan-ready:plan-1',
        kind: 'plan-ready',
        payload: { planId: brandId<PlanId>({ value: 'plan-1' }) },
      },
    });

    actions.primary?.run();

    await vi.waitFor(() => expect(spies.runPlan).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(spies.showToast).not.toHaveBeenCalled();
  });

  it('opens the first question on its address even when several are open', () => {
    storeState.sessionOpenQuestions = {
      [SESSION_ID]: [
        { id: brandId<OpenQuestionId>({ value: 'question-1' }), createdByAgentId: AGENT_ID },
      ],
    };
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'answer-questions:session-1',
        kind: 'answer-questions',
        payload: {
          count: 2,
          firstQuestion: {
            id: brandId<OpenQuestionId>({ value: 'question-1' }),
            createdByAgentId: AGENT_ID,
          },
          rootAgentId: null,
        },
      },
    });

    expect(actions.primary?.label).toBe('Answer');
    actions.primary?.run();

    expect(onSelectQuestions).not.toHaveBeenCalled();
    expect(spies.navigate).toHaveBeenCalledWith({
      to: agentPlace({ sessionId: SESSION_ID, agentId: AGENT_ID }),
    });
  });

  it('hands the questions lens the answer action when no question is known', () => {
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'answer-questions:session-1',
        kind: 'answer-questions',
        payload: { count: 2, firstQuestion: null, rootAgentId: null },
      },
    });

    void actions.primary?.run();

    expect(onSelectQuestions).toHaveBeenCalledTimes(1);
  });

  it('opens the question on its address when one question is out of view', () => {
    storeState.sessionOpenQuestions = {
      [SESSION_ID]: [
        { id: brandId<OpenQuestionId>({ value: 'question-1' }), createdByAgentId: AGENT_ID },
      ],
    };
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'answer-questions:session-1',
        kind: 'answer-questions',
        payload: {
          count: 1,
          firstQuestion: {
            id: brandId<OpenQuestionId>({ value: 'question-1' }),
            createdByAgentId: AGENT_ID,
          },
          rootAgentId: null,
        },
      },
    });

    actions.primary?.run();

    expect(onSelectQuestions).not.toHaveBeenCalled();
    expect(spies.navigate).toHaveBeenCalledWith({
      to: agentPlace({ sessionId: SESSION_ID, agentId: AGENT_ID }),
    });
  });

  it('mounts a proposed project with the reason the agent recorded', () => {
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'mount-project:project-web',
        kind: 'mount-project',
        payload: {
          projectId: WEB_ID,
          projectName: 'web',
          reason: 'needs the router',
          agentId: AGENT_ID,
          eventId: brandId<SessionEventId>({ value: 'event-1' }),
        },
      },
    });

    expect(actions.primary?.label).toBe('Mount');
    actions.primary?.run();

    expect(spies.ensureProjectMounted).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      projectId: WEB_ID,
      reason: 'needs the router',
    });
  });

  it('records the decline when the proposal is dismissed', () => {
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'mount-project:project-web',
        kind: 'mount-project',
        payload: {
          projectId: WEB_ID,
          projectName: 'web',
          reason: 'needs the router',
          agentId: AGENT_ID,
          eventId: brandId<SessionEventId>({ value: 'event-1' }),
        },
      },
    });

    actions.onDismiss?.();

    expect(spies.recordSessionEvent).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      kind: 'project_materialization_dismissed',
      payload: { projectId: WEB_ID, projectName: 'web', reason: 'needs the router' },
    });
  });

  it('opens the agent to review a pending permission request', () => {
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'approve-tool:agent-1',
        kind: 'approve-tool',
        band: 0,
        payload: {
          agentId: AGENT_ID,
          agentLabel: 'Tester',
          toolUseId: 'tool-1',
          toolName: 'pnpm test',
        },
      },
    });

    expect(actions.primary?.label).toBe('Review');
    actions.primary?.run();

    expect(spies.navigate).toHaveBeenCalledWith({
      to: agentPlace({ sessionId: SESSION_ID, agentId: AGENT_ID }),
    });
  });

  it('opens the provider sign-in in Connections', () => {
    spies.openStudio.mockClear();
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'sign-in:agent-1',
        kind: 'sign-in',
        band: 0,
        payload: { agentId: AGENT_ID, agentLabel: 'Implementer', providerId: 'anthropic' },
      },
    });

    expect(actions.primary?.label).toBe('Sign in');
    actions.primary?.run();

    expect(spies.openStudio).toHaveBeenCalledWith({
      studio: {
        kind: 'connections',
        focus: { kind: 'provider', provider: 'anthropic', action: 'login' },
      },
    });
  });

  it('retries a failed standalone agent as the same role', () => {
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'retry-agent:agent-1',
        kind: 'retry-agent',
        payload: { agentId: AGENT_ID, agentKind: 'debugger' },
      },
    });

    expect(actions.primary?.label).toBe('Retry');
    actions.primary?.run();

    expect(spies.spawnAgent).toHaveBeenCalledWith(SESSION_ID, {
      kindOverride: 'debugger',
      focus: 'none',
    });
  });

  it('asks the run of the session to continue with a reviewer', () => {
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'check-changes:agent-1',
        kind: 'check-changes',
        band: 3,
        payload: { agentId: AGENT_ID },
      },
    });

    expect(actions.primary?.label).toBe('Continue with Reviewer');
    actions.primary?.run();
    expect(continueWithRole).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      role: 'reviewer',
      work: 'Review the changes',
      sourceAgentId: null,
    });
    expect(spies.spawnAgent).not.toHaveBeenCalled();
  });

  it('pushes the named mount', () => {
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'push-branch:mount-web',
        kind: 'push-branch',
        band: 2,
        payload: {
          mountId: WEB_MOUNT_ID,
          projectId: WEB_ID,
          projectName: 'web',
          branch: 'feature/web',
          worktreePath: '/tmp/web',
          state: 'ahead',
          ahead: 4,
          behind: 0,
        },
      },
    });

    expect(actions.primary?.label).toBe('Push');
    actions.primary?.run();

    expect(spies.pushBranch).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      mountId: WEB_MOUNT_ID,
      mode: 'plain',
      cancelKey: `push:${WEB_MOUNT_ID}`,
    });
  });

  it('opens the history of a diverged branch instead of pushing it', () => {
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'push-branch:mount-web',
        kind: 'push-branch',
        band: 2,
        payload: {
          mountId: WEB_MOUNT_ID,
          projectId: WEB_ID,
          projectName: 'web',
          branch: 'feature/web',
          worktreePath: '/tmp/web',
          state: 'diverged',
          ahead: 2,
          behind: 3,
        },
      },
    });

    expect(actions.primary?.label).toBe('Review history');
    actions.primary?.run();

    expect(spies.openRewriteHistory).toHaveBeenCalledWith(SESSION_ID, '/tmp/web');
    expect(spies.pushBranch).not.toHaveBeenCalled();
  });

  describe('open-pr', () => {
    const openPrSuggestion = ({
      scribe,
    }: {
      readonly scribe?: ScribeRequestState | null;
    }): SessionSuggestion => ({
      ...suggestionBase,
      id: 'open-pr:mount-web',
      kind: 'open-pr',
      band: 2,
      payload: {
        mountId: WEB_MOUNT_ID,
        projectId: WEB_ID,
        projectName: 'web',
        branch: 'feature/web',
        worktreePath: '/tmp/web',
        ahead: 7,
        scribe: scribe ?? null,
        scribeError: null,
        targets: [],
      },
    });

    beforeEach(() => {
      storeState.sessionProjectMounts = {
        [SESSION_ID]: [
          {
            mountId: WEB_MOUNT_ID,
            projectId: WEB_ID,
            mountName: 'web',
            worktreePath: '/tmp/web',
            branch: 'feature/web',
          },
        ],
      };
    });

    it('asks Scribe for the text of the named mount and opens a ready pull request', async () => {
      const actions = actionsFor({ suggestion: openPrSuggestion({}) });

      expect(actions.primary?.label).toBe('Open pull request');
      await actions.primary?.run();

      expect(spies.requestScribe).toHaveBeenCalledWith({
        sessionId: SESSION_ID,
        mountId: WEB_MOUNT_ID,
        task: { kind: 'pr', closedPrNumber: null, references: [], isDraft: false, base: null },
      });
      expect(spies.navigate).not.toHaveBeenCalled();
      expect(spies.createPrForSession).not.toHaveBeenCalled();
    });

    it('opens the pull request with the text Scribe already wrote', async () => {
      const actions = actionsFor({ suggestion: openPrSuggestion({ scribe: 'ready' }) });

      expect(actions.primary?.label).toBe('Open pull request');
      await actions.primary?.run();

      expect(spies.openScribePullRequest).toHaveBeenCalledWith({ key: `pr:${WEB_MOUNT_ID}` });
      expect(spies.requestScribe).not.toHaveBeenCalled();
    });

    it('offers Stop and no button while Scribe writes, and stops that writing', async () => {
      const actions = actionsFor({ suggestion: openPrSuggestion({ scribe: 'writing' }) });

      expect(actions.primary).toBeNull();
      expect(actions.stop?.label).toBe('Stop');
      await actions.stop?.run();

      expect(spies.stopScribe).toHaveBeenCalledWith({ key: `pr:${WEB_MOUNT_ID}` });
    });

    it('asks Scribe again on Retry after a failed try, never opening with text it does not have', async () => {
      const actions = actionsFor({ suggestion: openPrSuggestion({ scribe: 'failed' }) });

      expect(actions.primary?.label).toBe('Open pull request');
      await actions.primary?.run();

      expect(spies.requestScribe).toHaveBeenCalledTimes(1);
      expect(spies.openScribePullRequest).not.toHaveBeenCalled();
    });

    it('lets a Scribe request that fails to start reach the failure line', async () => {
      spies.requestScribe.mockRejectedValueOnce(new Error('No provider is connected.'));
      const actions = actionsFor({ suggestion: openPrSuggestion({}) });

      await expect(actions.primary?.run()).rejects.toThrow('No provider is connected.');
    });

    it('lets a failed open of the ready text reach the failure line', async () => {
      spies.openScribePullRequest.mockRejectedValueOnce(new Error('The push was rejected.'));
      const actions = actionsFor({ suggestion: openPrSuggestion({ scribe: 'ready' }) });

      await expect(actions.primary?.run()).rejects.toThrow('The push was rejected.');
    });

    it('lets a stop that fails reach the failure line', async () => {
      spies.stopScribe.mockRejectedValueOnce(new Error('The agent would not stop.'));
      const actions = actionsFor({ suggestion: openPrSuggestion({ scribe: 'writing' }) });

      await expect(actions.stop?.run()).rejects.toThrow('The agent would not stop.');
    });

    it('has no button but a Stop once the pull request is being opened', () => {
      const running = beginCancellable({ key: `pr:${WEB_MOUNT_ID}` });

      const actions = actionsFor({ suggestion: openPrSuggestion({ scribe: 'creating' }) });

      expect(actions.primary).toBeNull();
      expect(actions.stop?.label).toBe('Stop');
      expect(actions.stop?.ariaLabel).toBe('Stop opening the pull request');
      running.end();
    });

    it('has no Stop while this window holds nothing to stop, as when a live pull request is edited', () => {
      const actions = actionsFor({ suggestion: openPrSuggestion({ scribe: 'creating' }) });

      expect(actions.primary).toBeNull();
      expect(actions.stop).toBeUndefined();
    });
  });

  it('attaches the recommended workflow with the session goal on Set up', () => {
    const actions = actionsFor({
      suggestion: {
        ...suggestionBase,
        id: 'continue-with-workflow:agent-1',
        kind: 'continue-with-workflow',
        band: 3,
        payload: {
          workflowId: brandId<WorkflowId>({ value: 'workflow-1' }),
          workflowName: 'Plan and ship',
        },
      },
    });

    expect(actions.primary?.label).toBe('Set up');
    actions.primary?.run();

    expect(spies.attachWorkflowToSession).toHaveBeenCalledWith(SESSION_ID, 'workflow-1', {
      goal: 'Ship the thing',
      navigate: true,
    });
  });
});

const EVERY_KIND = everySuggestionKind({
  sessionId: SESSION_ID,
  runId: RUN_ID,
  stepId: STEP_ID,
  agentId: AGENT_ID,
  webId: WEB_ID,
  webMountId: WEB_MOUNT_ID,
});

describe('every suggestion kind', () => {
  const OWN_TESTS: ReadonlyArray<SuggestionKind> = [
    'fix-checks',
    'run-failing-test',
    'next-script',
    'unmount-folder',
  ];

  it.each(SUGGESTION_KINDS.filter((kind) => !OWN_TESTS.includes(kind)))(
    '%s runs as a promise with a failure title, so the row can show pending',
    async (kind) => {
      const actions = actionsFor({ suggestion: EVERY_KIND[kind] });
      const primary = actions.primary;

      expect(primary).not.toBeNull();
      expect(
        primary?.failureTitle.startsWith("Couldn't") || primary?.failureTitle.includes("didn't"),
      ).toBe(true);
      const pending = primary?.run();
      expect(pending).toBeInstanceOf(Promise);
      await pending;
    },
  );

  it('archives the session on one click, through the shared archive with its Undo', async () => {
    const actions = actionsFor({ suggestion: EVERY_KIND['archive-session'] });

    expect(actions.primary?.label).toBe('Archive');
    expect(actions.primary?.requiresConfirm).toBeUndefined();
    await actions.primary?.run();

    expect(spies.archiveSessions).toHaveBeenCalledWith(
      expect.objectContaining({ sessions: [SESSION], showToast: spies.showToast }),
    );
  });

  it('fails loudly when the archive leaves the session where it was', async () => {
    spies.archiveSessions.mockResolvedValueOnce({ archived: [], failed: [SESSION] });
    const actions = actionsFor({ suggestion: EVERY_KIND['archive-session'] });

    await expect(actions.primary?.run()).rejects.toThrow('The session stays where it was.');
  });

  it('resumes every agent the restart stopped in one action', async () => {
    const actions = actionsFor({ suggestion: EVERY_KIND['resume-agents'] });

    expect(actions.primary?.label).toBe('Continue all');
    await actions.primary?.run();

    expect(spies.resumeStoppedAgents).toHaveBeenCalledWith({ sessionId: SESSION_ID });
  });

  it('hands a failed push back as a rejection so the row logs it once', async () => {
    spies.pushBranch.mockResolvedValueOnce({
      ok: false,
      error: 'rejected',
      reason: 'failed',
    });
    const actions = actionsFor({ suggestion: EVERY_KIND['push-branch'] });

    await expect(actions.primary?.run()).rejects.toThrow('rejected');
    expect(spies.reportError).not.toHaveBeenCalled();
    expect(spies.emitNotification).not.toHaveBeenCalled();
  });
});
