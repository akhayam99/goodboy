// @vitest-environment node
import type { ResolveAttemptBatch } from '../resolve/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  Agent,
  AgentId,
  ImplementationCluster,
  IsoDateTime,
  MountId,
  PlanId,
  PlanWithCount,
  PrComment,
  PullRequestState,
  Session,
  SessionId,
  WorkspaceId,
} from '@goodboy/types';
import { MODEL_CATALOGS } from '@goodboy/core/providers';
import { PROVIDER_IDS } from '@goodboy/types';
import { buildResolverAgentArgs } from '../../../features/chat/spawn-from-comment';
import {
  registerAutoUserTurnPort,
  type AutoUserTurnPort,
} from '../../../features/auto/autoUserTurnPort';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn() }));

const {
  invokeAgentInsertSpy,
  invokeAgentListSpy,
  addPlanConsumptionSpy,
  listConsumptionsForPlanSpy,
  listPlansForSessionSpy,
  fanOutClustersSpy,
  updateAgentConfigSpy,
} = vi.hoisted(() => ({
  invokeAgentInsertSpy: vi.fn(),
  invokeAgentListSpy: vi.fn(async () => [] as ReadonlyArray<Agent>),
  addPlanConsumptionSpy: vi.fn(async () => undefined),
  listConsumptionsForPlanSpy: vi.fn(async () => []),
  listPlansForSessionSpy: vi.fn(async () => [] as ReadonlyArray<PlanWithCount>),
  fanOutClustersSpy: vi.fn(async () => undefined),
  updateAgentConfigSpy: vi.fn(async () => undefined),
}));

vi.mock('../../../features/workflows/workflows', () => ({
  invokeAgentInsert: invokeAgentInsertSpy,
  invokeAgentList: invokeAgentListSpy,
}));

vi.mock('../../../features/plans/plans', () => ({
  addPlanConsumption: addPlanConsumptionSpy,
  listConsumptionsForPlan: listConsumptionsForPlanSpy,
  listPlansForSession: listPlansForSessionSpy,
}));

vi.mock('@goodboy/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@goodboy/db')>();
  return { ...actual, updateAgentConfig: updateAgentConfigSpy };
});

vi.mock('../workflows/clusterImplementation', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../workflows/clusterImplementation')>();
  return { ...actual, fanOutClusters: fanOutClustersSpy };
});

import { spawnAgent } from './spawnAgent';
import { brandedId } from '../../../features/history/testing/brandedId';
import { kindRouting, type AgentKind } from '../../../features/session/agent-kind';
import { beginSessionCreation, endSessionCreation } from '../session-view/sessionCreation';
import type { SetFn } from '../../slice-types';
import type { SendTurnResult } from '../turn/types';

const WS_ID = 'ws-1' as WorkspaceId;
const SESSION_ID = 'ses-1' as SessionId;
const PLAN_ID = 'plan-1' as PlanId;
const INSERTED_ID = 'agent-new' as AgentId;
const NOW = '2026-06-12T00:00:00.000Z' as IsoDateTime;

const TWO_CLUSTERS: ReadonlyArray<ImplementationCluster> = [
  { title: 'a', instructions: 'i1' },
  { title: 'b', instructions: 'i2' },
];

const ROUTED_CLUSTERS: ReadonlyArray<ImplementationCluster> = [
  {
    title: 'a',
    instructions: 'i1',
    routingProposal: {
      pick: { provider: 'anthropic', model: 'haiku-4.5', effort: 'low' },
      reason: 'a mechanical edit',
      source: 'agent',
      profile: { taskType: 'implementation', difficulty: 'light', basis: 'agent' },
    },
  },
  { title: 'b', instructions: 'i2' },
];

const PR = {
  number: 9108,
  title: 'resolve: foo',
  url: 'https://github.com/o/r/pull/9108',
  state: 'open',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: 'kay/foo',
  isDraft: false,
  reviewDecision: 'changes_requested',
  body: '',
  updatedAt: '2026-05-15T00:00:00Z',
} satisfies PullRequestState;

const COMMENT = {
  id: 'review-1',
  author: 'alice',
  authorAvatarUrl: null,
  body: 'this should use a helper',
  createdAt: '2026-05-15T10:00:00Z',
  url: 'https://github.com/o/r/pull/9108#discussion_r1',
  source: 'review',
  path: 'src/foo.ts',
  line: 42,
  resolved: false,
  threadId: 'PRRT_7',
} satisfies PrComment;

function makePlan(overrides: Partial<PlanWithCount> = {}): PlanWithCount {
  return {
    id: PLAN_ID,
    sessionId: SESSION_ID,
    agentId: 'agent-planner' as AgentId,
    title: 'the plan',
    bodyMd: 'do the thing',
    status: 'active',
    consumptionCount: 0,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function buildHarness(
  plans: ReadonlyArray<PlanWithCount>,
  sessionOverrides: Partial<Session> = {},
) {
  listPlansForSessionSpy.mockResolvedValue(plans);
  invokeAgentInsertSpy.mockResolvedValue({
    id: INSERTED_ID,
    sessionId: SESSION_ID,
    ordinal: 0,
    name: 'agent 1',
    status: 'pending',
    kind: 'implementer',
  } as Agent);
  invokeAgentListSpy.mockResolvedValue([]);

  const session: Session = {
    id: SESSION_ID,
    workspaceId: WS_ID,
    goal: 'g',
    state: { kind: 'idle', lastActivityAt: NOW },
    contextSlots: [],
    providerPreference: {
      defaultProvider: 'anthropic',
      allowTurnOverride: true,
    } as Session['providerPreference'],
    permissionMode: 'default' as Session['permissionMode'],
    workflowRuns: [],
    autoRun: false,
    titleUserEdited: false,
    createdAt: NOW,
    updatedAt: NOW,
    ...sessionOverrides,
  };
  const sendTurn = vi.fn(
    async (_arg: {
      sessionId: SessionId;
      agentId: AgentId;
      content: string;
      mountId?: string;
      onStarted?: () => void;
    }): Promise<SendTurnResult | undefined> => undefined,
  );
  const drainResolveQueue = vi.fn(async () => undefined);
  const reportError = vi.fn(async (_params: unknown) => undefined);
  const recordResolveAttempt = vi.fn(
    async (_params: {
      phase: string;
      instructions: string | null;
      humanInstructions?: string | null;
    }) => 'attempt-id',
  );
  const state = {
    recordResolveAttempt,
    drainResolveQueue,
    sessions: [session],
    phaseTemplates: { [WS_ID]: [] },
    sessionPhaseRuns: { [SESSION_ID]: [] },
    sessionPlans: { [SESSION_ID]: plans },
    planConsumptions: {},
    planStarts: {},
    activeLens: { [SESSION_ID]: 'agents' },
    selectedAgentId: {},
    agentTurnState: {},
    workspaceOverrides: {
      [WS_ID]: {
        roleModels: {
          planner: {
            providerId: 'anthropic',
            model: 'claude-opus-5',
            effort: 'high',
          },
        },
      },
    },
    transcripts: {},
    messages: {},
    agentModelOverride: {},
    agentProviderOverride: {},
    agentEffortOverride: {},
    agentKindOverride: {},
    sessionCreations: {},
    sendTurn,
    reportError,
  };
  const get = (() => state) as unknown as Parameters<typeof spawnAgent>[1];
  const set = vi.fn((update: Parameters<Parameters<typeof spawnAgent>[0]>[0]) => {
    const patch = typeof update === 'function' ? update(get()) : update;
    Object.assign(state, patch);
  });
  Object.assign(state, {
    beginSessionCreation: beginSessionCreation(set as unknown as SetFn),
    endSessionCreation: endSessionCreation(set as unknown as SetFn),
  });
  return {
    getState: get,
    drainResolveQueue,
    recordResolveAttempt,
    reportError,
    sendTurn,
    spawn: spawnAgent(set, get),
  };
}

const expectFannedOut = (clusters: ReadonlyArray<ImplementationCluster>) => {
  expect(fanOutClustersSpy).toHaveBeenCalledTimes(1);
  expect(fanOutClustersSpy).toHaveBeenCalledWith(
    expect.anything(),
    expect.anything(),
    SESSION_ID,
    expect.anything(),
    clusters,
    expect.any(String),
  );
};

describe('spawnAgent focus', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listConsumptionsForPlanSpy.mockResolvedValue([]);
  });

  it('leaves the current work surface alone when no focus is requested', async () => {
    const { getState, spawn } = buildHarness([]);

    await spawn(SESSION_ID, { name: 'quiet spawn' });

    expect(getState().selectedAgentId[SESSION_ID]).toBeUndefined();
  });

  it('routes an explicit focus through the work surface', async () => {
    const { getState, spawn } = buildHarness([]);

    await spawn(SESSION_ID, { name: 'loud spawn', focus: 'agent' });

    expect(getState().selectedAgentId[SESSION_ID]).toBe(INSERTED_ID);
  });

  it('clears the creation signal once the spawn settles', async () => {
    const { getState, spawn } = buildHarness([]);

    await spawn(SESSION_ID, { name: 'tracked spawn' });

    expect(getState().sessionCreations[SESSION_ID]).toEqual([]);
  });
});

describe('spawnAgent ordinals', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listConsumptionsForPlanSpy.mockResolvedValue([]);
  });

  it('gives two concurrent spawns in one session distinct ordinals', async () => {
    const { spawn } = buildHarness([]);
    const rows: Agent[] = [];
    invokeAgentInsertSpy.mockImplementation(
      async (args: { readonly ordinal: number; readonly name: string }) => {
        await new Promise((resolve) => setTimeout(resolve, 0));
        const row = {
          id: `agent-${rows.length}` as AgentId,
          sessionId: SESSION_ID,
          ordinal: args.ordinal,
          name: args.name,
          status: 'pending',
        } satisfies Agent;
        rows.push(row);
        return row;
      },
    );
    invokeAgentListSpy.mockImplementation(async () => [...rows]);

    await Promise.all([spawn(SESSION_ID, {}), spawn(SESSION_ID, {})]);

    expect(rows.map((row) => row.ordinal)).toEqual([0, 1]);
    expect(rows.map((row) => row.name)).toEqual(['agent 1', 'agent 2']);
  });
});

describe('spawnAgent ad-hoc cluster fan-out', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listConsumptionsForPlanSpy.mockResolvedValue([]);
  });

  it('persists an inferred kind when no override is provided', async () => {
    const { spawn } = buildHarness([]);

    await spawn(SESSION_ID, { name: 'debug startup crash' });

    expect(invokeAgentInsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'debugger', name: 'debug startup crash' }),
    );
  });

  it('seeds routing overrides from the workspace role model', async () => {
    const { getState, spawn } = buildHarness([]);

    await spawn(SESSION_ID, { kindOverride: 'planner' });

    expect(getState().agentModelOverride[INSERTED_ID]).toBe('opus-5');
    expect(getState().agentProviderOverride[INSERTED_ID]).toBe('anthropic');
    expect(getState().agentEffortOverride[INSERTED_ID]).toBe('high');
  });

  it('starts on the first On provider of the policy when no default is saved', async () => {
    const { getState, spawn } = buildHarness([]);
    Object.assign(getState().workspaceOverrides, {
      [WS_ID]: {
        providerPool: [
          { id: 'codex', state: 'on' },
          { id: 'anthropic', state: 'on' },
        ],
      },
    });

    await spawn(SESSION_ID, { kindOverride: 'implementer' });

    expect(getState().agentProviderOverride[INSERTED_ID]).toBe('codex');
  });

  it('never starts an agent on an Off provider, even the session default', async () => {
    const { getState, spawn } = buildHarness([]);
    Object.assign(getState().workspaceOverrides, {
      [WS_ID]: {
        providerPool: [
          { id: 'anthropic', state: 'off' },
          { id: 'cursor', state: 'backup' },
          { id: 'codex', state: 'on' },
        ],
      },
    });

    await spawn(SESSION_ID, { kindOverride: 'reviewer' });

    expect(getState().agentProviderOverride[INSERTED_ID]).toBe('codex');
  });

  it('keeps an explicit model while seeding omitted routing fields', async () => {
    const { getState, spawn } = buildHarness([]);

    await spawn(SESSION_ID, { kindOverride: 'planner', model: 'claude-sonnet-4-6' });

    expect(getState().agentModelOverride[INSERTED_ID]).toBe('claude-sonnet-4-6');
    expect(getState().agentProviderOverride[INSERTED_ID]).toBe('anthropic');
    expect(getState().agentEffortOverride[INSERTED_ID]).toBe('high');
  });

  it('writes the resolved routing onto the agent row and its db record', async () => {
    const { getState, spawn } = buildHarness([]);
    invokeAgentListSpy.mockResolvedValue([
      {
        id: INSERTED_ID,
        sessionId: SESSION_ID,
        ordinal: 0,
        name: 'agent 1',
        status: 'pending',
      } as Agent,
    ]);

    await spawn(SESSION_ID, { kindOverride: 'planner' });

    expect(getState().sessionPhaseRuns[SESSION_ID]?.[0]).toMatchObject({
      providerOverride: 'anthropic',
      modelOverride: 'opus-5',
      effort: 'high',
    });
    expect(updateAgentConfigSpy).toHaveBeenCalledWith(expect.anything(), INSERTED_ID, {
      providerOverride: 'anthropic',
      modelOverride: 'opus-5',
      effort: 'high',
    });
  });

  it('keeps the role default for a programmatic spawn even when the chat pins a model', async () => {
    const { getState, spawn } = buildHarness([], {
      providerOverride: 'anthropic',
      modelOverride: 'claude-opus-5',
      effort: 'high',
    });

    await spawn(SESSION_ID, { kindOverride: 'scout' });

    expect(getState().agentModelOverride[INSERTED_ID]).toBe('haiku-5.5');
    expect(getState().agentEffortOverride[INSERTED_ID]).toBe('medium');
  });

  it('fans out an explicit (triggeredPlanId) plan with 2+ clusters', async () => {
    const { sendTurn, spawn } = buildHarness([makePlan({ clusters: TWO_CLUSTERS })]);

    await spawn(SESSION_ID, { triggeredPlanId: PLAN_ID, kindOverride: 'implementer' });

    expectFannedOut(TWO_CLUSTERS);
    expect(addPlanConsumptionSpy).toHaveBeenCalledWith(PLAN_ID, INSERTED_ID);
    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('keeps the plan unused when the kickoff is refused, and says the agent did not start', async () => {
    const { sendTurn, reportError, spawn } = buildHarness([makePlan()]);
    sendTurn.mockImplementationOnce(async () => ({ blockedOverBudget: true }));

    await spawn(SESSION_ID, {
      triggeredPlanId: PLAN_ID,
      kindOverride: 'implementer',
      initialPrompt: 'build the ledger-core export',
    });

    await vi.waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: "The agent didn't start" }),
      ),
    );
    expect(addPlanConsumptionSpy).not.toHaveBeenCalled();
  });

  it('marks the plan used once the kickoff started', async () => {
    const { sendTurn, spawn } = buildHarness([makePlan()]);
    sendTurn.mockImplementationOnce(async (arg) => {
      arg.onStarted?.();
      return { blockedOverBudget: false };
    });

    await spawn(SESSION_ID, {
      triggeredPlanId: PLAN_ID,
      kindOverride: 'implementer',
      initialPrompt: 'build the ledger-core export',
    });

    await vi.waitFor(() =>
      expect(addPlanConsumptionSpy).toHaveBeenCalledWith(PLAN_ID, INSERTED_ID),
    );
  });

  it('holds the plan as starting until the kickoff started, then frees it', async () => {
    const { sendTurn, spawn, getState } = buildHarness([makePlan()]);
    const turn: { start: () => void } = { start: () => undefined };
    sendTurn.mockImplementationOnce(
      (arg) =>
        new Promise((resolve) => {
          turn.start = () => {
            arg.onStarted?.();
            resolve({ blockedOverBudget: false });
          };
        }),
    );
    const startsOf = () => getState().planStarts;

    await spawn(SESSION_ID, {
      triggeredPlanId: PLAN_ID,
      kindOverride: 'implementer',
      initialPrompt: 'build the ledger-core export',
    });

    expect(startsOf()[PLAN_ID]).toBe(1);
    turn.start();
    await vi.waitFor(() => expect(startsOf()[PLAN_ID]).toBeUndefined());
  });

  it('frees a starting plan when the kickoff is refused', async () => {
    const { sendTurn, spawn, getState, reportError } = buildHarness([makePlan()]);
    sendTurn.mockImplementationOnce(async () => ({ blockedOverBudget: true }));

    await spawn(SESSION_ID, {
      triggeredPlanId: PLAN_ID,
      kindOverride: 'implementer',
      initialPrompt: 'build the ledger-core export',
    });

    await vi.waitFor(() => expect(reportError).toHaveBeenCalled());
    expect(getState().planStarts[PLAN_ID]).toBeUndefined();
  });

  it('fans out the latest active plan with 2+ clusters (no triggeredPlanId)', async () => {
    const { sendTurn, spawn } = buildHarness([makePlan({ clusters: TWO_CLUSTERS })]);

    await spawn(SESSION_ID, { kindOverride: 'implementer' });

    expectFannedOut(TWO_CLUSTERS);
    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('cluster children cannot recursively materialize a cluster plan', async () => {
    const { spawn } = buildHarness([makePlan({ clusters: TWO_CLUSTERS })]);
    invokeAgentInsertSpy.mockResolvedValue({
      id: INSERTED_ID,
      sessionId: SESSION_ID,
      parentAgentId: 'container-1' as AgentId,
      ordinal: 1,
      name: 'cluster child',
      status: 'pending',
      kind: 'implementer',
    } as Agent);

    await spawn(SESSION_ID, {
      kindOverride: 'implementer',
      parentAgentId: 'container-1' as AgentId,
    });

    expect(fanOutClustersSpy).not.toHaveBeenCalled();
  });

  it('both container entry paths use the same routing decision contract', async () => {
    const { spawn } = buildHarness([makePlan({ clusters: ROUTED_CLUSTERS })]);

    await spawn(SESSION_ID, { kindOverride: 'implementer' });

    expect(fanOutClustersSpy).toHaveBeenCalledTimes(1);
    const call = fanOutClustersSpy.mock.calls[0] as unknown as ReadonlyArray<unknown>;
    const container = call[3] as Agent;
    const passed = call[4] as ReadonlyArray<ImplementationCluster>;
    expect(container.parentAgentId).toBeUndefined();
    expect(passed[0]?.routingProposal).toEqual(ROUTED_CLUSTERS[0]?.routingProposal);
    expect(passed[1]?.routingProposal).toBeUndefined();
  });

  it('does not fan out a single-cluster plan (kicks off the implementer directly)', async () => {
    const { sendTurn, spawn } = buildHarness([
      makePlan({ clusters: [{ title: 'only', instructions: 'i' }] }),
    ]);

    await spawn(SESSION_ID, { triggeredPlanId: PLAN_ID, kindOverride: 'implementer' });

    expect(fanOutClustersSpy).not.toHaveBeenCalled();
    expect(sendTurn).toHaveBeenCalledTimes(1);
  });

  it('kicks the agent off in the mount it was spawned on', async () => {
    const { sendTurn, spawn } = buildHarness([]);

    await spawn(SESSION_ID, {
      name: 'Rebase on main',
      initialPrompt: 'rebase this mount',
      mountId: 'mount-web' as never,
    });

    expect(sendTurn).toHaveBeenCalledTimes(1);
    expect(sendTurn.mock.calls[0]?.[0]?.mountId).toBe('mount-web');
  });

  it('stores the mount on the agent row it spawns', async () => {
    const { spawn } = buildHarness([]);

    await spawn(SESSION_ID, {
      name: 'CI fix',
      mountId: brandedId<MountId>({ value: 'mount-web' }),
    });

    expect(invokeAgentInsertSpy.mock.calls[0]?.[0]).toMatchObject({ mountId: 'mount-web' });
  });

  it('stores no mount on the row of an agent spawned without one', async () => {
    const { spawn } = buildHarness([]);

    await spawn(SESSION_ID, { name: 'Scout' });

    expect(invokeAgentInsertSpy.mock.calls[0]?.[0]).not.toHaveProperty('mountId');
  });

  it('logs a kickoff that fails before the transcript can show it', async () => {
    const { reportError, sendTurn, spawn } = buildHarness([]);
    sendTurn.mockRejectedValueOnce(new Error('every provider is signed out'));

    await spawn(SESSION_ID, { name: 'Scout', initialPrompt: 'look around' });

    await vi.waitFor(() =>
      expect(reportError).toHaveBeenCalledWith({
        recovery: { clause: 'check-state' },
        title: "The agent didn't start",
        error: new Error('every provider is signed out'),
        sessionId: SESSION_ID,
      }),
    );
    expect(reportError).toHaveBeenCalledTimes(1);
  });

  it('names no mount for an agent spawned without one', async () => {
    const { sendTurn, spawn } = buildHarness([]);

    await spawn(SESSION_ID, { name: 'Scout', initialPrompt: 'look around' });

    expect(sendTurn).toHaveBeenCalledTimes(1);
    expect(sendTurn.mock.calls[0]?.[0]).not.toHaveProperty('mountId');
  });

  it('honors an explicit initialPrompt instead of fanning out', async () => {
    const { sendTurn, spawn } = buildHarness([makePlan({ clusters: TWO_CLUSTERS })]);

    await spawn(SESSION_ID, {
      kindOverride: 'implementer',
      initialPrompt: 'fix the typo in README',
    });

    expect(fanOutClustersSpy).not.toHaveBeenCalled();
    expect(sendTurn).toHaveBeenCalledTimes(1);
    expect(sendTurn.mock.calls[0]?.[0]?.content).toContain('fix the typo in README');
  });

  it('keeps fanning out a clustered plan when a seed is passed', async () => {
    const { sendTurn, spawn } = buildHarness([makePlan({ clusters: TWO_CLUSTERS })]);

    await spawn(SESSION_ID, {
      kindOverride: 'implementer',
      seedPrompt: 'Follow-up from the planner.',
    });

    expect(fanOutClustersSpy).toHaveBeenCalledTimes(1);
    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('starts an agent with no plan or prompt on its seed', async () => {
    const { sendTurn, spawn } = buildHarness([]);

    await spawn(SESSION_ID, {
      kindOverride: 'debugger',
      seedPrompt: 'Follow-up from the reviewer.',
    });

    expect(sendTurn).toHaveBeenCalledTimes(1);
    expect(sendTurn.mock.calls[0]?.[0]?.content).toContain('Follow-up from the reviewer.');
  });

  it('lets an explicit prompt win over the seed', async () => {
    const { sendTurn, spawn } = buildHarness([]);

    await spawn(SESSION_ID, {
      kindOverride: 'debugger',
      initialPrompt: 'trace the crash',
      seedPrompt: 'Follow-up from the reviewer.',
    });

    const content = sendTurn.mock.calls[0]?.[0]?.content ?? '';
    expect(content).toContain('trace the crash');
    expect(content).not.toContain('Follow-up from the reviewer.');
  });

  it('persists a queued request instead of sending the resolver kickoff itself', async () => {
    const { drainResolveQueue, recordResolveAttempt, sendTurn, spawn } = buildHarness([]);
    const args = buildResolverAgentArgs({
      threads: [{ head: COMMENT, replies: [] }],
      pr: PR,
      hint: 'Avoid schema changes.',
    });

    await spawn(SESSION_ID, {
      kindOverride: 'resolver',
      initialPrompt: args.initialPrompt,
    });

    const request = recordResolveAttempt.mock.calls[0]?.[0];
    expect(request?.phase).toBe('queued');
    expect(request?.instructions).toContain('Judge the thread above on the merits.');
    expect(request?.instructions).toContain('Operator notes\nAvoid schema changes.');
    expect(sendTurn).not.toHaveBeenCalled();
    expect(drainResolveQueue).toHaveBeenCalledWith({ sessionId: SESSION_ID });
  });

  it('records only what the human wrote next to the full resolver text', async () => {
    const { recordResolveAttempt, spawn } = buildHarness([]);
    const args = buildResolverAgentArgs({
      threads: [{ head: COMMENT, replies: [] }],
      pr: PR,
      hint: 'Avoid schema changes.',
    });

    await spawn(SESSION_ID, {
      kindOverride: 'resolver',
      initialPrompt: args.initialPrompt,
      humanPrompt: args.humanPrompt,
    });

    const request = recordResolveAttempt.mock.calls[0]?.[0];
    expect(request?.instructions).toBe(args.initialPrompt);
    expect(request?.humanInstructions).toBe(args.humanPrompt);
    expect(request?.humanInstructions).toContain('Avoid schema changes.');
    expect(request?.humanInstructions).not.toContain('Judge the thread above on the merits');
  });

  it('keeps the whole text as the human part when no split was given', async () => {
    const { recordResolveAttempt, spawn } = buildHarness([]);

    await spawn(SESSION_ID, { kindOverride: 'resolver', initialPrompt: 'fix the rounding' });

    expect(recordResolveAttempt.mock.calls[0]?.[0]?.humanInstructions).toBeNull();
  });

  it('records the batch and its launch choice on the queued attempt', async () => {
    const { recordResolveAttempt, spawn } = buildHarness([]);
    const batch = {
      batchId: 'batch-1',
      launchChoice: {
        provider: 'anthropic',
        model: 'claude-sonnet-5',
        effort: null,
        commitStyle: 'new',
        hint: null,
      },
    } satisfies ResolveAttemptBatch;

    await spawn(SESSION_ID, {
      kindOverride: 'resolver',
      initialPrompt: 'fix the rounding',
      resolveBatch: batch,
    });

    expect(recordResolveAttempt).toHaveBeenCalledWith(expect.objectContaining({ batch }));
  });

  it('persists every combined source thread and the first compatibility thread', async () => {
    const { spawn } = buildHarness([]);
    const args = buildResolverAgentArgs({
      threads: [
        { head: COMMENT, replies: [] },
        {
          head: {
            ...COMMENT,
            id: 'review-2',
            threadId: 'PRRT_8',
            url: 'https://github.com/o/r/pull/9108#discussion_r2',
          },
          replies: [],
        },
      ],
      pr: PR,
    });

    await spawn(SESSION_ID, {
      kindOverride: 'resolver',
      initialPrompt: args.initialPrompt,
      sourceThreadIds: args.sourceThreadIds,
    });

    expect(invokeAgentInsertSpy).toHaveBeenCalledOnce();
    expect(invokeAgentInsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceThreadId: 'PRRT_7',
        sourceThreadIds: ['PRRT_7', 'PRRT_8'],
      }),
    );
  });

  it('consumes the plan on ad-hoc fan-out so a re-spawn cannot fan out again', async () => {
    const { spawn } = buildHarness([makePlan({ clusters: TWO_CLUSTERS })]);

    await spawn(SESSION_ID, { kindOverride: 'implementer' });

    expectFannedOut(TWO_CLUSTERS);
    expect(addPlanConsumptionSpy).toHaveBeenCalledWith(PLAN_ID, INSERTED_ID);
  });

  it('fans out a plan with 2+ clusters even if status is not active', async () => {
    const { sendTurn, spawn } = buildHarness([
      makePlan({ clusters: TWO_CLUSTERS, status: 'superseded' }),
    ]);

    await spawn(SESSION_ID, { triggeredPlanId: PLAN_ID, kindOverride: 'implementer' });

    expectFannedOut(TWO_CLUSTERS);
    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('fans out an earlier clustered plan when the latest-overall plan has no clusters', async () => {
    const CLUSTERED_ID = 'plan-clustered' as PlanId;
    const { sendTurn, spawn } = buildHarness([
      makePlan({ id: CLUSTERED_ID, clusters: TWO_CLUSTERS }),
      makePlan({ id: 'plan-latest' as PlanId, clusters: undefined, status: 'active' }),
    ]);

    await spawn(SESSION_ID, { kindOverride: 'implementer' });

    expectFannedOut(TWO_CLUSTERS);
    expect(sendTurn).not.toHaveBeenCalled();
  });
});

describe('spawnAgent runs what every launch point shows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listConsumptionsForPlanSpy.mockResolvedValue([]);
  });

  const KINDS: ReadonlyArray<AgentKind> = [
    'resolver',
    'reviewer',
    'implementer',
    'debugger',
    'scout',
    'generic',
  ];

  it('runs each kind on the workspace default provider and its pins, as the launch shows it', async () => {
    for (const kind of KINDS) {
      updateAgentConfigSpy.mockClear();
      const { getState, spawn } = buildHarness([]);
      const roleModels = {
        reviewer: { providerId: 'anthropic', model: 'claude-opus-5', effort: 'high' },
      } as const;
      Object.assign(getState(), {
        workspaceOverrides: { [WS_ID]: { defaultProviderId: 'codex', roleModels } },
      });
      const shown = kindRouting({ kind, roleModels, defaultProvider: 'codex' });

      await spawn(SESSION_ID, { kindOverride: kind });

      const ran = {
        providerOverride: shown.provider,
        modelOverride: shown.model,
        effort: shown.effort,
      };
      expect(updateAgentConfigSpy, kind).toHaveBeenCalledWith(expect.anything(), INSERTED_ID, ran);
      expect(shown.provider, kind).toBe(kind === 'reviewer' ? 'anthropic' : 'codex');
    }
  });

  it('never runs a model hidden from the pickers', async () => {
    const { getState, spawn } = buildHarness([]);
    Object.assign(getState(), {
      settings: { 'providers.hiddenModels': JSON.stringify({ anthropic: ['sonnet-5.5'] }) },
    });

    await spawn(SESSION_ID, { kindOverride: 'implementer' });

    expect(updateAgentConfigSpy).toHaveBeenCalledWith(expect.anything(), INSERTED_ID, {
      providerOverride: 'anthropic',
      modelOverride: 'sonnet-5',
      effort: 'medium',
    });
  });

  it('runs a hidden model the owner picks by hand for one agent', async () => {
    const { getState, spawn } = buildHarness([]);
    Object.assign(getState(), {
      settings: { 'providers.hiddenModels': JSON.stringify({ anthropic: ['opus-5'] }) },
    });

    await spawn(SESSION_ID, {
      kindOverride: 'implementer',
      provider: 'anthropic',
      model: 'opus-5',
    });

    expect(updateAgentConfigSpy).toHaveBeenCalledWith(
      expect.anything(),
      INSERTED_ID,
      expect.objectContaining({ providerOverride: 'anthropic', modelOverride: 'opus-5' }),
    );
  });

  it('says so inline and starts nothing when every model is hidden', async () => {
    const { getState, reportError, spawn } = buildHarness([]);
    const everyModel = Object.fromEntries(
      PROVIDER_IDS.map((provider) => [provider, MODEL_CATALOGS[provider].map((m) => m.key)]),
    );
    Object.assign(getState(), {
      settings: { 'providers.hiddenModels': JSON.stringify(everyModel) },
    });

    await expect(spawn(SESSION_ID, { kindOverride: 'implementer' })).rejects.toThrow(
      'Every model this agent could use is hidden',
    );

    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'No model is allowed for this agent',
        recovery: { action: { kind: 'open-settings', scope: 'providers' } },
      }),
    );
    expect(invokeAgentInsertSpy).not.toHaveBeenCalled();
  });
});

describe('spawnAgent for an Auto agent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listConsumptionsForPlanSpy.mockResolvedValue([]);
    registerAutoUserTurnPort({ port: null });
  });

  const GOAL = 'Plan the retry-safe credit retries for Harborline';

  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('refuses a provider that cannot confine a read-only agent and starts nothing', async () => {
    const port = vi.fn<AutoUserTurnPort>(async () => 'queued');
    registerAutoUserTurnPort({ port });
    for (const provider of ['opencode', 'openrouter', 'moonshot'] as const) {
      const { reportError, sendTurn, spawn } = buildHarness([]);

      await expect(
        spawn(SESSION_ID, {
          kindOverride: 'auto',
          provider,
          model: 'big-pickle',
          initialPrompt: GOAL,
        }),
      ).rejects.toThrow('Auto only reads');

      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: "The Lead can't run on this provider" }),
      );
      expect(sendTurn).not.toHaveBeenCalled();
    }
    expect(invokeAgentInsertSpy).not.toHaveBeenCalled();
    expect(port).not.toHaveBeenCalled();
  });

  it('hands the first message to the Auto runtime and sends no plain turn', async () => {
    const port = vi.fn<AutoUserTurnPort>(async () => 'queued');
    registerAutoUserTurnPort({ port });
    const { sendTurn, spawn } = buildHarness([]);
    const onKickoffAccepted = vi.fn();

    const agentId = await spawn(SESSION_ID, {
      kindOverride: 'auto',
      initialPrompt: GOAL,
      onKickoffAccepted,
    });
    await settle();

    expect(port).toHaveBeenCalledWith({
      agentId,
      sessionId: SESSION_ID,
      workspaceId: WS_ID,
      text: GOAL,
      userText: GOAL,
      origin: 'system',
    });
    expect(sendTurn).not.toHaveBeenCalled();
    expect(onKickoffAccepted).toHaveBeenCalledTimes(1);
  });

  it('says so when the runtime lost the message, and does not call it accepted', async () => {
    registerAutoUserTurnPort({ port: vi.fn<AutoUserTurnPort>(async () => 'lost') });
    const { reportError, sendTurn, spawn } = buildHarness([]);
    const onKickoffAccepted = vi.fn();

    await spawn(SESSION_ID, { kindOverride: 'auto', initialPrompt: GOAL, onKickoffAccepted });
    await settle();

    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "The Lead didn't start", sessionId: SESSION_ID }),
    );
    expect(onKickoffAccepted).not.toHaveBeenCalled();
    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('reports a runtime that throws', async () => {
    registerAutoUserTurnPort({
      port: vi.fn<AutoUserTurnPort>(async () => {
        throw new Error('database is locked');
      }),
    });
    const { reportError, spawn } = buildHarness([]);

    await spawn(SESSION_ID, { kindOverride: 'auto', initialPrompt: GOAL });
    await settle();

    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "The Lead didn't start" }),
    );
  });

  it('keeps the plain turn when there is no runtime to take it', async () => {
    const { sendTurn, spawn } = buildHarness([]);

    await spawn(SESSION_ID, { kindOverride: 'auto', initialPrompt: GOAL });

    expect(sendTurn).toHaveBeenCalledWith(expect.objectContaining({ content: GOAL }));
  });

  it('leaves every other kind on the plain turn even with a runtime', async () => {
    const port = vi.fn<AutoUserTurnPort>(async () => 'queued');
    registerAutoUserTurnPort({ port });
    const { sendTurn, spawn } = buildHarness([]);

    await spawn(SESSION_ID, { kindOverride: 'implementer', initialPrompt: GOAL });

    expect(port).not.toHaveBeenCalled();
    expect(sendTurn).toHaveBeenCalledTimes(1);
  });

  it('sends nothing for an Auto agent whose start is deferred', async () => {
    const port = vi.fn<AutoUserTurnPort>(async () => 'queued');
    registerAutoUserTurnPort({ port });
    const { sendTurn, spawn } = buildHarness([]);

    await spawn(SESSION_ID, {
      kindOverride: 'auto',
      initialPrompt: GOAL,
      shouldDeferKickoff: true,
    });

    expect(port).not.toHaveBeenCalled();
    expect(sendTurn).not.toHaveBeenCalled();
  });
});
