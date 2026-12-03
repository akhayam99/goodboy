// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IsoDateTime, Session, SessionId, WorkflowId, WorkflowRunId } from '@goodboy/types';

const { clearStopSpy } = vi.hoisted(() => ({
  clearStopSpy: vi.fn(async (_params: unknown) => true),
}));

vi.mock('@goodboy/db', async () =>
  (await import('../../../test/dbMock')).createDbMock({
    clearWorkflowRunStop: clearStopSpy,
  }),
);

vi.mock('../../../shared/lib/db', () => ({ tauriDatabase: {} }));

import { continueWorkflowRun } from './continueWorkflowRun';

const SESSION_ID = 'session-1' as SessionId;
const RUN_ID = 'run-1' as WorkflowRunId;
const NOW = '2026-07-31T00:00:00.000Z' as IsoDateTime;

type State = Record<string, unknown>;

const session = (overrides: Record<string, unknown> = {}): Session =>
  ({
    id: SESSION_ID,
    workspaceId: 'workspace-1',
    goal: 'Ship it',
    state: { kind: 'idle', lastActivityAt: NOW },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
    permissionMode: 'default',
    workflowRuns: [
      {
        id: RUN_ID,
        workflowId: 'workflow-1' as WorkflowId,
        ordinal: 0,
        currentStep: 0,
        autoRun: true,
        triggerMode: 'immediate',
        executionMode: 'dynamic',
        orchestrationOutcome: 'done',
        orchestrationStop: { kind: 'failure', message: 'boom' },
        ...overrides,
      },
    ],
    autoRun: true,
    titleUserEdited: false,
    createdAt: NOW,
    updatedAt: NOW,
  }) as unknown as Session;

const harness = (state: State) => {
  const set = vi.fn((updater: unknown) => {
    if (typeof updater === 'function') {
      Object.assign(state, (updater as (current: State) => State)(state));
      return;
    }
    Object.assign(state, updater as State);
  });
  return { set: set as never, get: (() => state) as never };
};

const baseState = (overrides: Record<string, unknown> = {}): State => {
  const state: State = {
    sessions: [session(overrides)],
    orchestrateNextStep: vi.fn(async () => undefined),
    maybeAutoAdvanceWorkflow: vi.fn(async () => undefined),
  };
  return state;
};

type CloseParams = {
  readonly state: State;
  readonly executionMode: 'static' | 'dynamic';
};

const closeRunIn = ({ state, executionMode }: CloseParams): ReadonlyArray<Session> => {
  const closed = [
    session({
      executionMode,
      orchestrationOutcome: 'done',
      orchestrationStop: { kind: 'closed', message: 'Closed by you' },
    }),
  ];
  state['sessions'] = closed;
  return closed;
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('continueWorkflowRun', () => {
  it('reopens a completed run and asks the orchestrator for more', async () => {
    const state = baseState();
    const { set, get } = harness(state);

    await continueWorkflowRun(set, get)(SESSION_ID, RUN_ID);

    expect(clearStopSpy).toHaveBeenCalledWith({
      db: {},
      workflowRunId: RUN_ID,
      shouldClearOutcome: true,
      shouldReopenClosed: false,
    });
    const run = (state['sessions'] as ReadonlyArray<Session>)[0]!.workflowRuns[0]!;
    expect(run.orchestrationOutcome).toBeUndefined();
    expect(run.orchestrationStop).toBeUndefined();
    expect(state['orchestrateNextStep']).toHaveBeenCalledWith(SESSION_ID, RUN_ID);
  });

  it('resumes a static run through the auto advance, with no orchestrator', async () => {
    const state = baseState({ executionMode: 'static', orchestrationStop: undefined });
    const { set, get } = harness(state);

    await continueWorkflowRun(set, get)(SESSION_ID, RUN_ID);

    expect(state['maybeAutoAdvanceWorkflow']).toHaveBeenCalledWith(SESSION_ID);
    expect(state['orchestrateNextStep']).not.toHaveBeenCalled();
  });

  it.each([
    ['refuses the clear', false],
    ['clears before the close write', true],
  ])('keeps the run closed when Close lands while storage %s', async (_label, isCleared) => {
    const state = baseState({ executionMode: 'static' });
    const closed: Array<ReadonlyArray<Session>> = [];
    clearStopSpy.mockImplementationOnce(async () => {
      closed.push(closeRunIn({ state, executionMode: 'static' }));
      return isCleared;
    });
    const { set, get } = harness(state);

    await continueWorkflowRun(set, get)(SESSION_ID, RUN_ID);

    expect(closed).toHaveLength(1);
    expect(state['sessions']).toEqual(closed[0]);
    expect(state['maybeAutoAdvanceWorkflow']).not.toHaveBeenCalled();
    expect(state['orchestrateNextStep']).not.toHaveBeenCalled();
  });

  it('does not ask the orchestrator when Close lands while a dynamic run reopens', async () => {
    const state = baseState();
    const closed: Array<ReadonlyArray<Session>> = [];
    clearStopSpy.mockImplementationOnce(async () => {
      closed.push(closeRunIn({ state, executionMode: 'dynamic' }));
      return true;
    });
    const { set, get } = harness(state);

    await continueWorkflowRun(set, get)(SESSION_ID, RUN_ID);

    expect(state['sessions']).toEqual(closed[0]);
    expect(state['orchestrateNextStep']).not.toHaveBeenCalled();
  });
});
