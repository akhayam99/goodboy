// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type {
  AgentId,
  IsoDateTime,
  PlanId,
  PlanWithCount,
  ProviderRunId,
  SessionArtifact,
  SessionId,
  TurnState,
} from '@goodboy/types';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn() }));
vi.mock('../../../shared/lib/db', () => ({
  tauriDatabase: { exec: vi.fn(), execute: vi.fn(), select: vi.fn() },
}));

import { aStoredPlan } from '../../../test/planFixtures';
import { createPlansSlice } from './index';

const SESSION_ID = 'ses-1' as SessionId;
const PLAN_ID = 'plan-1' as PlanId;
const CREATOR_AGENT_ID = 'agent-planner' as AgentId;
const NOW = '2026-05-23T00:00:00.000Z' as IsoDateTime;

const makePlan = (): PlanWithCount => ({
  id: PLAN_ID,
  sessionId: SESSION_ID,
  agentId: CREATOR_AGENT_ID,
  title: 't',
  bodyMd: 'b',
  status: 'active',
  consumptionCount: 0,
  createdAt: NOW,
  updatedAt: NOW,
});

type FakeState = {
  sessionArtifacts: Record<SessionId, ReadonlyArray<SessionArtifact>>;
  agentTurnState: Record<AgentId, TurnState>;
  planStarts: Record<PlanId, number>;
  spawnAgent: ReturnType<typeof vi.fn>;
};

const buildSlice = (state: FakeState) => {
  const set = vi.fn();
  const get = (() => state) as unknown as Parameters<typeof createPlansSlice>[0]['get'];
  return createPlansSlice({
    set: set as unknown as Parameters<typeof createPlansSlice>[0]['set'],
    get,
  });
};

const defaultState = (overrides: Partial<FakeState> = {}): FakeState => ({
  sessionArtifacts: {
    [SESSION_ID]: [
      aStoredPlan({ id: PLAN_ID, sessionId: SESSION_ID, agentId: CREATOR_AGENT_ID }, makePlan()),
    ],
  },
  agentTurnState: {},
  planStarts: {},
  spawnAgent: vi.fn(async () => 'spawned' as AgentId),
  ...overrides,
});

describe('runPlan', () => {
  it('starts an implementer for the plan without taking focus', async () => {
    const state = defaultState();

    const result = await buildSlice(state).runPlan(SESSION_ID, PLAN_ID);

    expect(result).toEqual({ kind: 'started', agentId: 'spawned' });
    expect(state.spawnAgent).toHaveBeenCalledTimes(1);
    expect(state.spawnAgent.mock.calls[0]).toEqual([
      SESSION_ID,
      { triggeredPlanId: PLAN_ID, kindOverride: 'implementer', focus: 'none' },
    ]);
  });

  it('starts when the plan is not in the store yet', async () => {
    const state = defaultState({ sessionArtifacts: {} });

    const result = await buildSlice(state).runPlan(SESSION_ID, PLAN_ID);

    expect(result.kind).toBe('started');
  });

  it('refuses a second start while the first one is still starting', async () => {
    const state = defaultState({ planStarts: { [PLAN_ID]: 1 } });

    const result = await buildSlice(state).runPlan(SESSION_ID, PLAN_ID);

    expect(result).toEqual({ kind: 'refused', reason: 'This plan is already starting' });
    expect(state.spawnAgent).not.toHaveBeenCalled();
  });

  describe('the planner is revising the plan', () => {
    const revising: TurnState = {
      kind: 'running',
      runId: 'run-2' as ProviderRunId,
      startedAt: NOW,
    };

    it('refuses and spawns nothing', async () => {
      const state = defaultState({ agentTurnState: { [CREATOR_AGENT_ID]: revising } });

      const result = await buildSlice(state).runPlan(SESSION_ID, PLAN_ID);

      expect(result).toEqual({
        kind: 'refused',
        reason: 'The planner is revising this plan',
      });
      expect(state.spawnAgent).not.toHaveBeenCalled();
    });

    it('runs once the turn that wrote the plan is the one that finished', async () => {
      const state = defaultState({
        sessionArtifacts: {
          [SESSION_ID]: [
            aStoredPlan({
              id: PLAN_ID,
              sessionId: SESSION_ID,
              agentId: CREATOR_AGENT_ID,
              sourceTurnId: 'run-2',
            }),
          ],
        },
        agentTurnState: { [CREATOR_AGENT_ID]: revising },
      });

      const result = await buildSlice(state).runPlan(SESSION_ID, PLAN_ID);

      expect(result.kind).toBe('started');
    });
  });
});
