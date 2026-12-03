// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type Agent,
  type StepId,
  type Workflow,
  type WorkflowOrchestrationStopKind,
  type WorkflowRun,
} from '@goodboy/types';
import {
  TEST_NOW,
  aSession,
  aWorkflowRun,
  anAgent,
  nextWorkflowId,
  nextWorkspaceId,
} from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../storyHarness';

const spies = vi.hoisted(() => ({
  updateOutcome: vi.fn(async () => undefined),
  updateStop: vi.fn(async () => undefined),
  updateTriggerMode: vi.fn(async () => undefined),
  updateAutoRun: vi.fn(async () => undefined),
  clearStop: vi.fn(async () => true),
}));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);
vi.mock('../../../features/chat/turn', async () =>
  (await import('../../storyHarness')).turnModuleMock(),
);
vi.mock('../../../features/workflows/workflows', async () =>
  (await import('../../storyHarness')).workflowsModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../storyHarness')).dbModuleMock({
    updateWorkflowRunOrchestrationOutcome: spies.updateOutcome,
    updateWorkflowRunOrchestrationStop: spies.updateStop,
    updateSessionWorkflowTriggerMode: spies.updateTriggerMode,
    updateSessionWorkflowAutoRun: spies.updateAutoRun,
    clearWorkflowRunStop: spies.clearStop,
  }),
);

import { readNow } from './readNow';

const WORKSPACE_ID = nextWorkspaceId();
const WORKFLOW_ID = nextWorkflowId();

const WORKFLOW: Workflow = {
  id: WORKFLOW_ID,
  workspaceId: WORKSPACE_ID,
  name: 'Close the books',
  description: '',
  steps: [
    {
      id: brandId<StepId>({ value: 'step-reconcile' }),
      workflowId: WORKFLOW_ID,
      ordinal: 0,
      name: 'Reconcile',
      promptPrefix: '',
    },
  ],
  createdAt: TEST_NOW,
  updatedAt: TEST_NOW,
};

type StateParams = {
  readonly stop: WorkflowOrchestrationStopKind | null;
  readonly executionMode: 'static' | 'dynamic';
  readonly agentStatus: Agent['status'];
};

const session = aSession({ workspaceId: WORKSPACE_ID });

const runWith = ({ stop, executionMode }: Omit<StateParams, 'agentStatus'>): WorkflowRun =>
  aWorkflowRun({
    workflowId: WORKFLOW_ID,
    triggerMode: 'manual',
    executionMode,
    ...(stop === null ? {} : { orchestrationStop: { kind: stop, message: 'Older run' } }),
  });

let useAppStore: StoryStore;

const actions = {
  sendTurn: vi.fn(async () => ({ blockedOverBudget: false })),
  orchestrateNextStep: vi.fn(async () => undefined),
  maybeAutoAdvanceWorkflow: vi.fn(async () => undefined),
  activateWorkflowAgent: vi.fn(async () => undefined),
  cancelCurrentTurn: vi.fn(async () => undefined),
};

const seed = ({ stop, executionMode, agentStatus }: StateParams): WorkflowRun => {
  const run = runWith({ stop, executionMode });
  const agent = anAgent({
    sessionId: session.id,
    workflowRunId: run.id,
    stepId: WORKFLOW.steps[0]!.id,
    name: 'Reconcile',
    status: agentStatus,
  });
  useAppStore.setState({
    sessions: [{ ...session, workflowRuns: [run] }],
    phaseTemplates: { [WORKSPACE_ID]: [WORKFLOW] },
    sessionPhaseRuns: { [session.id]: [agent] },
    agentTurnState: {},
    orchestratorReadingHints: {},
    ...actions,
  });
  return run;
};

const expectNothingRestarted = (): void => {
  expect(spies.updateOutcome).not.toHaveBeenCalled();
  expect(spies.updateStop).not.toHaveBeenCalled();
  expect(spies.updateTriggerMode).not.toHaveBeenCalled();
  expect(spies.updateAutoRun).not.toHaveBeenCalled();
  expect(spies.clearStop).not.toHaveBeenCalled();
  expect(storySpies.invokeAgentUpdateStatus).not.toHaveBeenCalled();
  for (const action of Object.values(actions)) {
    expect(action).not.toHaveBeenCalled();
  }
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  vi.clearAllMocks();
});

const CASES = (['retired', 'closed'] as const).flatMap((stop) =>
  (['blocked', 'failed', 'stopped'] as const).map((agentStatus) => ({ stop, agentStatus })),
);

describe.each(CASES)(
  'a $stop run with a $agentStatus step is read only',
  ({ stop, agentStatus }) => {
    it.each(['static', 'dynamic'] as const)(
      'continueWorkflowRun does nothing on a %s run',
      async (executionMode) => {
        const run = seed({ stop, executionMode, agentStatus });

        await useAppStore.getState().continueWorkflowRun(session.id, run.id);

        expectNothingRestarted();
      },
    );

    it('retryWorkflowOrchestration does nothing', async () => {
      const run = seed({ stop, executionMode: 'dynamic', agentStatus });

      await useAppStore.getState().retryWorkflowOrchestration(session.id, run.id);

      expectNothingRestarted();
    });

    it.each(['static', 'dynamic'] as const)(
      'startWorkflowRun does nothing on a %s run',
      async (executionMode) => {
        const run = seed({ stop, executionMode, agentStatus });

        await useAppStore.getState().startWorkflowRun(session.id, run.id);

        expectNothingRestarted();
      },
    );

    it('recoverStuckStep sends no check turn', async () => {
      const run = seed({ stop, executionMode: 'static', agentStatus });

      await useAppStore
        .getState()
        .recoverStuckStep({ sessionId: session.id, workflowRunId: run.id });

      expectNothingRestarted();
    });

    it('skipStuckStepAndAdvance skips nothing and starts nothing', async () => {
      const run = seed({ stop, executionMode: 'static', agentStatus });
      const emitNotification = vi.fn(async () => undefined);
      useAppStore.setState({ emitNotification });

      await useAppStore
        .getState()
        .skipStuckStepAndAdvance(session.id, run.id, { shouldGoOn: true });

      expectNothingRestarted();
      expect(emitNotification).not.toHaveBeenCalled();
    });

    it('readNow neither cancels a step nor restarts the decision', async () => {
      const run = seed({ stop, executionMode: 'dynamic', agentStatus });

      await readNow({
        set: useAppStore.setState,
        get: useAppStore.getState,
        sessionId: session.id,
        workflowRunId: run.id,
        hintIds: ['hint-1'],
      });

      expectNothingRestarted();
      expect(useAppStore.getState().orchestratorReadingHints).toEqual({});
    });
  },
);

describe('a run with no stop still restarts', () => {
  it('continues a dynamic run', async () => {
    const run = seed({ stop: null, executionMode: 'dynamic', agentStatus: 'failed' });

    await useAppStore.getState().continueWorkflowRun(session.id, run.id);

    expect(actions.orchestrateNextStep).toHaveBeenCalledWith(session.id, run.id);
  });

  it('retries a dynamic run', async () => {
    const run = seed({ stop: null, executionMode: 'dynamic', agentStatus: 'failed' });

    await useAppStore.getState().retryWorkflowOrchestration(session.id, run.id);

    expect(actions.orchestrateNextStep).toHaveBeenCalledWith(session.id, run.id);
  });

  it('checks a failed step with a turn', async () => {
    const run = seed({ stop: null, executionMode: 'static', agentStatus: 'failed' });

    await useAppStore.getState().recoverStuckStep({ sessionId: session.id, workflowRunId: run.id });

    expect(actions.sendTurn).toHaveBeenCalledOnce();
  });

  it('skips a failed step', async () => {
    const run = seed({ stop: null, executionMode: 'static', agentStatus: 'failed' });

    await useAppStore.getState().skipStuckStepAndAdvance(session.id, run.id);

    expect(storySpies.invokeAgentUpdateStatus).toHaveBeenCalledOnce();
  });

  it('starts a queued static run', async () => {
    const run = seed({ stop: null, executionMode: 'static', agentStatus: 'pending' });

    await useAppStore.getState().startWorkflowRun(session.id, run.id);

    expect(spies.updateTriggerMode).toHaveBeenCalledOnce();
  });
});
