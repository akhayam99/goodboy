import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  Agent,
  AgentId,
  EffortLevel,
  ProviderId,
  SessionId,
  WorkflowRoutingDecision,
  WorkflowRunId,
  WorkflowTaskProfile,
} from '@goodboy/types';
import { resolveModelArgs, resolveStoredModelSelection } from '@goodboy/core/providers';
import {
  isWorkflowRoutingDecision,
  isWorkflowTaskProfile,
  parseRoutingJson,
  stringifyRoutingJson,
} from '@goodboy/db';
import type { GetFn, SetFn } from './types';

const hoisted = vi.hoisted(() => {
  const insertArgs: Array<Record<string, unknown>> = [];
  const calls: Array<string> = [];
  return {
    insertArgs,
    calls,
    summarizeWorkflowAgentOutput: vi.fn(async () => {
      calls.push('summarize');
      return 'the model summary';
    }),
    invokeAgentInsertBatch: vi.fn(
      async ({
        children,
      }: {
        parentAgentId: string;
        children: ReadonlyArray<Record<string, unknown>>;
      }) => {
        const agents = children.map((args, index) => {
          insertArgs.push(args);
          return { id: `child-${index + 1}` as AgentId, ...args } as unknown as Agent;
        });
        return { inserted: true, agents };
      },
    ),
    invokeAgentList: vi.fn(async () => [] as Agent[]),
    invokeAgentUpdateStatus: vi.fn(async () => {
      calls.push('persist');
      return undefined;
    }),
    invokeWorkflowNodeRoutingUpdate: vi.fn(async () => undefined),
    worktreeChangedFiles: vi.fn(
      async (params: { worktreePath: string; baseBranch?: string | null }) => {
        void params;
        return { paths: [] as string[], additions: 0, deletions: 0, numstat: '' };
      },
    ),
  };
});

vi.mock('../../../features/worktree/worktree', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../features/worktree/worktree')>()),
  worktreeChangedFiles: hoisted.worktreeChangedFiles,
}));

vi.mock('../../../features/workflows/workflows', () => ({
  invokeAgentInsertBatch: hoisted.invokeAgentInsertBatch,
  invokeAgentList: hoisted.invokeAgentList,
  invokeAgentUpdateStatus: hoisted.invokeAgentUpdateStatus,
  invokeWorkflowNodeRoutingUpdate: hoisted.invokeWorkflowNodeRoutingUpdate,
}));

vi.mock('./summarizeWorkflowAgentOutput', () => ({
  summarizeWorkflowAgentOutput: hoisted.summarizeWorkflowAgentOutput,
}));

import { nextAgentId } from '@goodboy/types/testing';
import { FAN_OUT_MAX_CHILDREN } from '@goodboy/core/roles';
import { advanceScoutTree, fanOutAgents, joinFanOutParent } from './scoutTree';

const SID = 'sess-1' as SessionId;

const container = (over: Partial<Agent> = {}): Agent => ({
  id: 'container' as AgentId,
  sessionId: SID,
  ordinal: 0,
  name: 'root scout',
  status: 'running',
  kind: 'scout',
  ...over,
});

const areas = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    area: `area-${i}`,
    query: `q-${i}`,
    module: null,
    fixtures: [],
    topFrame: null,
    sharedFrames: [],
  }));

function makeStore(c: Agent) {
  const sendTurn = vi.fn(async (_args: { content: string }) => undefined);
  const emitNotification = vi.fn(async () => undefined);
  const state: Record<string, unknown> = {
    sessionPhaseRuns: { [SID]: [c] },
    agentModelOverride: {},
    agentKindOverride: {},
    stepSummaryDegraded: {},
    degradedStepOutputs: {},
    scoutSelfExploreTasked: {},
    transcripts: {},
    agentTurnState: {},
    sessions: [],
    providers: CONNECTED_PROVIDERS,
    sendTurn,
    emitNotification,
  };
  const get = (() => state) as unknown as GetFn;
  const set = ((u: unknown) => {
    const patch =
      typeof u === 'function'
        ? (u as (s: Record<string, unknown>) => Record<string, unknown>)(state)
        : (u as Record<string, unknown>);
    Object.assign(state, patch);
  }) as unknown as SetFn;
  return { state, get, set, sendTurn, emitNotification };
}

afterEach(() => {
  hoisted.insertArgs.length = 0;
  hoisted.calls.length = 0;
  vi.clearAllMocks();
});

describe('scout fan-out workflowRunId propagation', () => {
  it('propagates the container workflowRunId to every spawned sub-scout', async () => {
    const c = container({ workflowRunId: 'wf-1' as WorkflowRunId });
    const { get, set } = makeStore(c);

    await fanOutAgents({
      set: set,
      get: get,
      sessionId: SID,
      container: c,
      areas: areas(3),
      role: 'scout',
    });

    expect(hoisted.insertArgs).toHaveLength(3);
    for (const args of hoisted.insertArgs) {
      expect(args.workflowRunId).toBe('wf-1');
    }
  });

  it('omits workflowRunId for an ad-hoc scout container that has none', async () => {
    const c = container();
    const { get, set } = makeStore(c);

    await fanOutAgents({
      set: set,
      get: get,
      sessionId: SID,
      container: c,
      areas: areas(2),
      role: 'scout',
    });

    expect(hoisted.insertArgs).toHaveLength(2);
    for (const args of hoisted.insertArgs) {
      expect(args.workflowRunId).toBeUndefined();
    }
  });

  it('materializes every sub-scout through one parent-scoped batch', async () => {
    const c = container({ workflowRunId: 'wf-1' as WorkflowRunId });
    const { get, set } = makeStore(c);

    await fanOutAgents({
      set: set,
      get: get,
      sessionId: SID,
      container: c,
      areas: areas(3),
      role: 'scout',
    });

    expect(hoisted.invokeAgentInsertBatch).toHaveBeenCalledTimes(1);
    const call = hoisted.invokeAgentInsertBatch.mock.calls[0]![0];
    expect(call.parentAgentId).toBe('container');
    expect(call.children).toHaveLength(3);
  });

  it('leaves no children and starts nothing when the batch fails', async () => {
    const c = container({ workflowRunId: 'wf-1' as WorkflowRunId });
    const { get, set, sendTurn, state } = makeStore(c);
    hoisted.invokeAgentInsertBatch.mockRejectedValueOnce(new Error('database is locked'));

    await expect(
      fanOutAgents({
        set: set,
        get: get,
        sessionId: SID,
        container: c,
        areas: areas(3),
        role: 'scout',
      }),
    ).rejects.toThrow('database is locked');

    expect(hoisted.insertArgs).toHaveLength(0);
    expect(hoisted.invokeAgentList).not.toHaveBeenCalled();
    expect(hoisted.invokeAgentUpdateStatus).not.toHaveBeenCalled();
    expect(sendTurn).not.toHaveBeenCalled();
    expect(Object.keys(state.transcripts as Record<string, unknown>)).toEqual([]);
  });

  it('does not start a second batch for a parent the backend already materialized', async () => {
    const c = container({ workflowRunId: 'wf-1' as WorkflowRunId });
    const { get, set, sendTurn } = makeStore(c);
    hoisted.invokeAgentInsertBatch.mockResolvedValueOnce({ inserted: false, agents: [] });

    await fanOutAgents({
      set: set,
      get: get,
      sessionId: SID,
      container: c,
      areas: areas(3),
      role: 'scout',
    });

    expect(sendTurn).not.toHaveBeenCalled();
    expect(hoisted.invokeAgentUpdateStatus).not.toHaveBeenCalled();
    expect(hoisted.invokeAgentList).not.toHaveBeenCalled();
  });

  it('spawns children as scouts parented to the container in this session', async () => {
    const c = container({ workflowRunId: 'wf-1' as WorkflowRunId });
    const { get, set } = makeStore(c);

    await fanOutAgents({
      set: set,
      get: get,
      sessionId: SID,
      container: c,
      areas: areas(2),
      role: 'scout',
    });

    for (const args of hoisted.insertArgs) {
      expect(args.kind).toBe('scout');
      expect(args.parentAgentId).toBe('container');
      expect(args.sessionId).toBe(SID);
    }
  });

  it('kicks off a turn for each spawned sub-scout', async () => {
    const c = container({ workflowRunId: 'wf-1' as WorkflowRunId });
    const { get, set, sendTurn } = makeStore(c);

    await fanOutAgents({
      set: set,
      get: get,
      sessionId: SID,
      container: c,
      areas: areas(3),
      role: 'scout',
    });

    expect(sendTurn).toHaveBeenCalledTimes(3);
    for (const [args] of sendTurn.mock.calls) {
      expect(args.content).toContain('<<scout-domains keywords="auth,db,routing">>');
      expect(args.content).toContain('2 to 4 single-word keywords');
    }
  });

  it('does not fan out (no inserts, no status flip) for fewer than 2 areas', async () => {
    const c = container({ workflowRunId: 'wf-1' as WorkflowRunId });
    const { get, set } = makeStore(c);

    await fanOutAgents({
      set: set,
      get: get,
      sessionId: SID,
      container: c,
      areas: areas(1),
      role: 'scout',
    });

    expect(hoisted.insertArgs).toHaveLength(0);
    expect(hoisted.invokeAgentUpdateStatus).not.toHaveBeenCalled();
  });

  it('caps fan-out at FAN_OUT_MAX_CHILDREN, still propagating workflowRunId, and notifies on drop', async () => {
    const c = container({ workflowRunId: 'wf-9' as WorkflowRunId });
    const { get, set, emitNotification } = makeStore(c);

    await fanOutAgents({
      set: set,
      get: get,
      sessionId: SID,
      container: c,
      areas: areas(FAN_OUT_MAX_CHILDREN + 2),
      role: 'scout',
    });

    expect(hoisted.insertArgs).toHaveLength(FAN_OUT_MAX_CHILDREN);
    for (const args of hoisted.insertArgs) {
      expect(args.workflowRunId).toBe('wf-9');
    }
    expect(emitNotification).toHaveBeenCalled();
  });
});

const WS = 'ws-1';

function makeAdvanceStore(runs: ReadonlyArray<Agent>, fanout: boolean) {
  const sendTurn = vi.fn(async (_args: { content: string }) => undefined);
  const emitNotification = vi.fn(async () => undefined);
  const refreshUnreadWorkspaces = vi.fn(async () => undefined);
  const state: Record<string, unknown> = {
    sessionPhaseRuns: { [SID]: runs },
    agentModelOverride: {},
    agentKindOverride: {},
    stepSummaryDegraded: {},
    degradedStepOutputs: {},
    scoutSelfExploreTasked: {},
    transcripts: {},
    agentTurnState: {},
    sessionNudges: {},
    workspaceOverrides: { [WS]: { parallelAgents: fanout } },
    sessions: [{ id: SID, workspaceId: WS, providerPreference: { defaultProvider: 'anthropic' } }],
    providers: CONNECTED_PROVIDERS,
    sendTurn,
    emitNotification,
    refreshUnreadWorkspaces,
  };
  const get = (() => state) as unknown as GetFn;
  const set = ((u: unknown) => {
    const patch =
      typeof u === 'function'
        ? (u as (s: Record<string, unknown>) => Record<string, unknown>)(state)
        : (u as Record<string, unknown>);
    Object.assign(state, patch);
  }) as unknown as SetFn;
  return { state, get, set, sendTurn, emitNotification };
}

const scoutAgent = (over: Partial<Agent> = {}): Agent => ({
  id: 'scout' as AgentId,
  sessionId: SID,
  ordinal: 0,
  name: 'scout',
  status: 'running',
  kind: 'scout',
  ...over,
});

const freshScout = (over: Partial<Agent> = {}): Agent => scoutAgent({ id: nextAgentId(), ...over });

const splitText = (n: number) =>
  [
    '<<fan-out>>',
    JSON.stringify(Array.from({ length: n }, (_, i) => ({ area: `area-${i}`, query: `q-${i}` }))),
    '<</fan-out>>',
  ].join('\n');

describe('the reviewer fan-out condition', () => {
  const reviewerRun = (base: string | null, projectBase: string | null) => {
    const reviewer = scoutAgent({ id: 'rev' as AgentId, kind: 'reviewer' });
    const store = makeAdvanceStore([reviewer], true);
    Object.assign(store.state, {
      sessionWorktrees: { [SID]: ['/wt/ledger'] },
      projects: [{ id: 'project-ledger', baseBranch: projectBase }],
      sessionProjectMounts: {
        [SID]: [
          {
            mountId: 'mount-ledger',
            projectId: 'project-ledger',
            worktreePath: '/wt/ledger',
            baseBranch: base,
            isAttached: true,
          },
        ],
      },
    });
    return store;
  };

  it('measures the diff against the base branch of the mount', async () => {
    const { get, set } = reviewerRun('develop', 'main');

    await advanceScoutTree(set, get)(SID, 'rev' as AgentId, splitText(3));

    expect(hoisted.worktreeChangedFiles).toHaveBeenCalledWith({
      worktreePath: '/wt/ledger',
      baseBranch: 'develop',
    });
  });

  it('measures the diff against the project base when the mount has none', async () => {
    const { get, set } = reviewerRun(null, 'develop');

    await advanceScoutTree(set, get)(SID, 'rev' as AgentId, splitText(3));

    expect(hoisted.worktreeChangedFiles).toHaveBeenCalledWith({
      worktreePath: '/wt/ledger',
      baseBranch: 'develop',
    });
  });

  it('leaves the base to Rust when neither names one', async () => {
    const { get, set } = reviewerRun(null, null);

    await advanceScoutTree(set, get)(SID, 'rev' as AgentId, splitText(3));

    expect(hoisted.worktreeChangedFiles).toHaveBeenCalledWith({
      worktreePath: '/wt/ledger',
      baseBranch: null,
    });
  });
});

describe('advanceScoutTree split decision', () => {
  it('fans out into sub-scouts when the domain is too large and fan-out is enabled', async () => {
    const root = scoutAgent({ id: 'root-on' as AgentId });
    const { get, set } = makeAdvanceStore([root], true);

    await advanceScoutTree(set, get)(SID, 'root-on' as AgentId, splitText(3));

    expect(hoisted.insertArgs).toHaveLength(3);
    for (const args of hoisted.insertArgs) {
      expect(args.kind).toBe('scout');
      expect(args.parentAgentId).toBe('root-on');
    }
  });

  it('self-explores in one agent without spawning sub-scouts when fan-out is disabled', async () => {
    const root = scoutAgent({ id: 'root-off' as AgentId });
    const { get, set, sendTurn } = makeAdvanceStore([root], false);

    await advanceScoutTree(set, get)(SID, 'root-off' as AgentId, splitText(3));

    expect(hoisted.insertArgs).toHaveLength(0);
    expect(sendTurn).toHaveBeenCalledTimes(1);
    const [payload] = sendTurn.mock.calls[0]!;
    expect(payload.content).toMatch(/do not split/i);
  });

  it('does not fan out past the depth cap even with a split marker', async () => {
    const root = scoutAgent({ id: 'r' as AgentId });
    const mid = scoutAgent({ id: 'm' as AgentId, parentAgentId: 'r' as AgentId });
    const leaf = scoutAgent({ id: 'leaf' as AgentId, parentAgentId: 'm' as AgentId });
    const { get, set } = makeAdvanceStore([root, mid, leaf], true);

    await advanceScoutTree(set, get)(SID, 'leaf' as AgentId, splitText(3));

    expect(hoisted.insertArgs).toHaveLength(0);
  });

  it('summarizes an ordinary completed scout before persisting its findings', async () => {
    const scout = scoutAgent({ id: 'summary-scout' as AgentId, name: 'summary-scout' });
    const assistantText = `${'h'.repeat(1500)}middle${'t'.repeat(400)}`;
    const { get, set } = makeAdvanceStore([scout], true);

    await advanceScoutTree(set, get)(SID, scout.id, assistantText);

    expect(hoisted.summarizeWorkflowAgentOutput).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: SID, output: assistantText }),
    );
    expect(hoisted.invokeAgentUpdateStatus).toHaveBeenCalledWith(
      scout.id,
      expect.objectContaining({ outputSummary: 'the model summary' }),
    );
  });

  it('starts the parent synthesis only after the child summary is persisted', async () => {
    const parent = scoutAgent({ id: 'parent' as AgentId, name: 'parent' });
    const child = scoutAgent({
      id: 'child' as AgentId,
      name: 'child',
      parentAgentId: 'parent' as AgentId,
    });
    const { get, set, sendTurn } = makeAdvanceStore([parent, child], true);
    hoisted.invokeAgentList.mockResolvedValue([
      parent,
      { ...child, status: 'completed', outputSummary: 'the model summary' },
    ]);

    await advanceScoutTree(set, get)(SID, child.id, 'the raw finding');

    expect(hoisted.calls).toEqual(['summarize', 'persist']);
    expect(sendTurn).toHaveBeenCalledTimes(1);
    expect(sendTurn.mock.calls[0]?.[0]?.content).toContain('the model summary');
  });

  it('consolidates the parent even while a delegated answer is still running beside the scouts', async () => {
    const parent = scoutAgent({ id: 'delegating-parent' as AgentId, name: 'parent' });
    const child = scoutAgent({
      id: 'scout-child' as AgentId,
      name: 'child',
      parentAgentId: 'delegating-parent' as AgentId,
    });
    const delegate = scoutAgent({
      id: 'delegate-child' as AgentId,
      name: 'answer: pick a database',
      ordinal: 1,
      status: 'running',
      parentAgentId: 'delegating-parent' as AgentId,
      sourceKind: 'open_question',
      sourceThreadId: 'oq-1',
    });
    const { get, set, sendTurn } = makeAdvanceStore([parent, child, delegate], true);
    hoisted.invokeAgentList.mockResolvedValue([
      parent,
      { ...child, status: 'completed', outputSummary: 'the model summary' },
      delegate,
    ]);

    await advanceScoutTree(set, get)(SID, child.id, 'the raw finding');

    expect(sendTurn).toHaveBeenCalledTimes(1);
    const content = sendTurn.mock.calls[0]?.[0]?.content ?? '';
    expect(content).toContain('the model summary');
    expect(content).not.toContain('answer: pick a database');
  });

  it.each(['blocked', 'stopped'] as const)(
    'consolidates the parent when a sibling ended %s and the last scout completes',
    async (status) => {
      const parent = freshScout({ name: 'parent' });
      const finished = freshScout({
        name: 'finished',
        parentAgentId: parent.id,
      });
      const ended = freshScout({
        name: 'ended',
        ordinal: 1,
        status,
        parentAgentId: parent.id,
      });
      const { get, set, sendTurn } = makeAdvanceStore([parent, finished, ended], true);
      hoisted.invokeAgentList.mockResolvedValue([
        parent,
        { ...finished, status: 'completed', outputSummary: 'the model summary' },
        ended,
      ]);

      await advanceScoutTree(set, get)(SID, finished.id, 'the raw finding');

      expect(sendTurn).toHaveBeenCalledTimes(1);
      const content = sendTurn.mock.calls[0]?.[0]?.content ?? '';
      expect(content).toContain('the model summary');
      expect(content).toContain(`[ended] (${status})`);
    },
  );

  it('consolidates the parent when the last scout to end is the blocked one, and only once', async () => {
    const parent = freshScout({ name: 'parent' });
    const done = freshScout({
      name: 'done',
      status: 'completed',
      outputSummary: 'the model summary',
      parentAgentId: parent.id,
    });
    const blocked = freshScout({
      name: 'blocked',
      ordinal: 1,
      status: 'blocked',
      parentAgentId: parent.id,
    });
    const { get, set, sendTurn } = makeAdvanceStore([parent, done, blocked], true);

    await joinFanOutParent(set, get)({ sessionId: SID, agentId: blocked.id });
    await joinFanOutParent(set, get)({ sessionId: SID, agentId: blocked.id });

    expect(sendTurn).toHaveBeenCalledTimes(1);
    expect(sendTurn.mock.calls[0]?.[0]?.content).toContain('[blocked] (blocked)');
  });

  it('waits while a sibling still runs and ignores an agent that is not a fan-out child', async () => {
    const parent = freshScout({ name: 'parent' });
    const running = freshScout({
      name: 'running',
      status: 'running',
      parentAgentId: parent.id,
    });
    const blocked = freshScout({
      name: 'blocked',
      ordinal: 1,
      status: 'blocked',
      parentAgentId: parent.id,
    });
    const lone = freshScout({ name: 'lone', status: 'blocked' });
    const { get, set, sendTurn } = makeAdvanceStore([parent, running, blocked, lone], true);

    await joinFanOutParent(set, get)({ sessionId: SID, agentId: blocked.id });
    await joinFanOutParent(set, get)({ sessionId: SID, agentId: lone.id });

    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('keeps a wireframe scout on its own report path, away from the generic summarizer', async () => {
    const root = scoutAgent({ id: 'wireframe-root' as AgentId, kind: 'wireframe' });
    const child = scoutAgent({
      id: 'wireframe-child' as AgentId,
      parentAgentId: 'wireframe-root' as AgentId,
    });
    const { get, set } = makeAdvanceStore([root, child], true);

    await advanceScoutTree(set, get)(SID, child.id, 'cited `src/app.tsx` in the report');

    expect(hoisted.summarizeWorkflowAgentOutput).not.toHaveBeenCalled();
    expect(hoisted.invokeAgentUpdateStatus).toHaveBeenCalledWith(
      child.id,
      expect.objectContaining({
        outputSummary: expect.stringContaining('cited `src/app.tsx` in the report'),
      }),
    );
  });
});

const CONNECTED_PROVIDERS = [
  { id: 'anthropic', connection: 'connected' },
  { id: 'codex', connection: 'connected' },
];

const ROUTED_SESSION = {
  id: SID,
  workspaceId: WS,
  providerPreference: { defaultProvider: 'anthropic' },
  workflowRuns: [],
};

const mixedSplitText = [
  '<<fan-out>>',
  JSON.stringify([
    {
      area: 'auth',
      query: 'map the session guards',
      provider: 'anthropic',
      model: 'opus-5.5',
      effort: 'high',
      taskType: 'exploration',
      difficulty: 'heavy',
      modelReason: 'auth spans four packages',
    },
    {
      area: 'copy',
      query: 'list the settings strings',
      provider: 'anthropic',
      model: 'haiku-5.5',
      taskType: 'exploration',
      difficulty: 'light',
      modelReason: 'a string sweep needs no depth',
    },
  ]),
  '<</fan-out>>',
].join('\n');

function makeRoutedStore(runs: ReadonlyArray<Agent>) {
  const sendTurn = vi.fn(async (_args: { content: string }) => undefined);
  const emitNotification = vi.fn(async () => undefined);
  const refreshUnreadWorkspaces = vi.fn(async () => undefined);
  const state: Record<string, unknown> = {
    sessionPhaseRuns: { [SID]: runs },
    agentModelOverride: {},
    agentProviderOverride: {},
    agentEffortOverride: {},
    agentKindOverride: {},
    stepSummaryDegraded: {},
    degradedStepOutputs: {},
    scoutSelfExploreTasked: {},
    transcripts: {},
    agentTurnState: {},
    sessionNudges: {},
    workspaceOverrides: { [WS]: { parallelAgents: true } },
    sessions: [ROUTED_SESSION],
    providers: CONNECTED_PROVIDERS,
    providerCooldowns: {},
    budgetAlerts: [],
    sendTurn,
    emitNotification,
    refreshUnreadWorkspaces,
  };
  const get = (() => state) as unknown as GetFn;
  const set = ((u: unknown) => {
    const patch =
      typeof u === 'function'
        ? (u as (s: Record<string, unknown>) => Record<string, unknown>)(state)
        : (u as Record<string, unknown>);
    Object.assign(state, patch);
  }) as unknown as SetFn;
  return { state, get, set, sendTurn, emitNotification };
}

const legacySplitText = [
  '<<fan-out>>',
  JSON.stringify([
    { area: 'rename the symbol', query: 'rename the helper in one file' },
    {
      area: 'rewrite the resolver',
      query: [
        'Redesign the routing resolver so precedence is one pass, then migrate database rows,',
        'then rewrite the callers across packages/core and apps/desktop.',
        '1. map the callers',
        '2. rewrite the resolver',
        '3. migrate the rows',
      ].join('\n'),
    },
  ]),
  '<</fan-out>>',
].join('\n');

type ExecutionRecord = Readonly<{
  agentId: AgentId;
  provider: ProviderId | null;
  model: string | null;
  effort: EffortLevel | null;
  args: ReadonlyArray<string>;
}>;

type CaptureParams = {
  readonly state: Record<string, unknown>;
  readonly sendTurn: ReturnType<typeof vi.fn>;
};

const captureExecutions = ({ state, sendTurn }: CaptureParams): ReadonlyArray<ExecutionRecord> => {
  const records: Array<ExecutionRecord> = [];
  sendTurn.mockImplementation(async ({ agentId }: { readonly agentId: AgentId }) => {
    const runs = (state.sessionPhaseRuns as Record<string, ReadonlyArray<Agent>>)[SID] ?? [];
    const agent = runs.find((candidate) => candidate.id === agentId) ?? null;
    const provider = (agent?.providerOverride ?? null) as ProviderId | null;
    const model = agent?.modelOverride ?? null;
    const effort = (agent?.effort ?? null) as EffortLevel | null;
    if (provider === null || model === null) {
      records.push({ agentId, provider, model, effort, args: [] });
      return undefined;
    }
    const stored = resolveStoredModelSelection({
      provider,
      id: model,
      ...(effort !== null && { effort }),
    });
    records.push({
      agentId,
      provider,
      model,
      effort,
      args: resolveModelArgs({ provider, selection: stored.selection }).args,
    });
    return undefined;
  });
  return records;
};

const reloadedScout = ({
  id,
  args,
}: {
  readonly id: string;
  readonly args: Record<string, unknown>;
}): Agent => {
  const decision = parseRoutingJson({
    value: stringifyRoutingJson({
      value: (args.routingDecision ?? null) as WorkflowRoutingDecision | null,
      isValid: isWorkflowRoutingDecision,
      field: 'routing decision',
    }),
    isValid: isWorkflowRoutingDecision,
    field: 'routing decision',
  });
  const profile = parseRoutingJson({
    value: stringifyRoutingJson({
      value: (args.taskProfile ?? null) as WorkflowTaskProfile | null,
      isValid: isWorkflowTaskProfile,
      field: 'task profile',
    }),
    isValid: isWorkflowTaskProfile,
    field: 'task profile',
  });
  return {
    id: id as AgentId,
    sessionId: SID,
    parentAgentId: args.parentAgentId as AgentId,
    ordinal: args.ordinal as number,
    name: args.name as string,
    status: 'pending',
    kind: 'scout',
    ...(args.providerOverride !== undefined && {
      providerOverride: args.providerOverride as ProviderId,
    }),
    ...(args.modelOverride !== undefined && { modelOverride: args.modelOverride as string }),
    ...(args.effort !== undefined && { effort: args.effort as EffortLevel }),
    ...(decision !== null && { routingDecision: decision }),
    ...(profile !== null && { taskProfile: profile }),
  } as Agent;
};

describe('scout child routing lifecycle', () => {
  it('legacy children use their own profile', async () => {
    const root = scoutAgent({ id: 'legacy-root' as AgentId });
    const { get, set } = makeRoutedStore([root]);

    await advanceScoutTree(set, get)(SID, root.id, legacySplitText);

    expect(hoisted.insertArgs).toHaveLength(2);
    expect(hoisted.insertArgs[0]?.taskProfile).toEqual({
      taskType: 'general',
      difficulty: 'light',
      basis: 'heuristic',
    });
    expect(hoisted.insertArgs[1]?.taskProfile).toEqual({
      taskType: 'general',
      difficulty: 'heavy',
      basis: 'heuristic',
    });
    for (const args of hoisted.insertArgs) {
      const decision = args.routingDecision as WorkflowRoutingDecision;
      expect(decision.source).toBe('kind_default');
      expect(decision.proposal).toBeNull();
      expect(args.routingLock).toBeUndefined();
    }
  });

  it('routing survives database reopen and reaches execution', async () => {
    const root = scoutAgent({ id: 'reopen-root' as AgentId });
    const { state, get, set, sendTurn } = makeRoutedStore([root]);
    hoisted.invokeAgentList.mockImplementation(async () => [
      root,
      ...hoisted.insertArgs.map((args, index) => reloadedScout({ id: `child-${index + 1}`, args })),
    ]);
    const executions = captureExecutions({ state, sendTurn });

    await advanceScoutTree(set, get)(SID, root.id, mixedSplitText);

    expect(hoisted.insertArgs).toHaveLength(2);
    expect(executions).toEqual([
      {
        agentId: 'child-1',
        provider: 'anthropic',
        model: 'opus-5.5',
        effort: 'high',
        args: ['--model', 'claude-opus-5-5', '--effort', 'high'],
      },
      {
        agentId: 'child-2',
        provider: 'anthropic',
        model: 'haiku-5.5',
        effort: 'medium',
        args: ['--model', 'claude-haiku-5-5', '--effort', 'medium'],
      },
    ]);
  });

  it('availability changes before activation: an automatic child recovers', async () => {
    const root = scoutAgent({ id: 'cooldown-root' as AgentId });
    const { state, get, set, sendTurn } = makeRoutedStore([root]);
    state.providerCooldowns = { anthropic: Date.now() + 60_000 };
    hoisted.invokeAgentList.mockImplementation(async () => [
      root,
      ...hoisted.insertArgs.map((args, index) => reloadedScout({ id: `child-${index + 1}`, args })),
    ]);
    const executions = captureExecutions({ state, sendTurn });

    await advanceScoutTree(set, get)(SID, root.id, mixedSplitText);

    expect(hoisted.insertArgs).toHaveLength(2);
    for (const args of hoisted.insertArgs) {
      const decision = args.routingDecision as WorkflowRoutingDecision;
      expect(decision.source).toBe('kind_default');
      expect(decision.adjustment).toBe('cooldown');
      expect(decision.reason).toContain('cooling down after a limit.');
      expect(args.providerOverride).toBe('codex');
    }
    expect(executions).toHaveLength(2);
    for (const execution of executions) {
      expect(execution.provider).toBe('codex');
      expect(execution.args.length).toBeGreaterThan(0);
    }
  });

  it('availability changes before activation: a hard budget spawns nothing', async () => {
    const root = scoutAgent({ id: 'budget-root' as AgentId });
    const { state, get, set, sendTurn, emitNotification } = makeRoutedStore([root]);
    state.budgetAlerts = [
      {
        id: 'alert-1',
        kind: 'session-exceeded',
        sessionId: SID,
        currentUsd: 12,
        capUsd: 10,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ];
    const executions = captureExecutions({ state, sendTurn });

    await advanceScoutTree(set, get)(SID, root.id, mixedSplitText);

    expect(hoisted.insertArgs).toHaveLength(0);
    expect(hoisted.invokeAgentInsertBatch).not.toHaveBeenCalled();
    expect(executions).toHaveLength(0);
    expect(emitNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'agent-auto-spawn',
        severity: 'warning',
        title: `Agent fan-out held for ${root.name}`,
        body: expect.any(String),
        sessionId: SID,
      }),
    );
  });
});

describe('per-child fan-out routing', () => {
  it('siblings with different difficulty persist distinct provider-qualified picks', async () => {
    const root = scoutAgent({ id: 'routed-root' as AgentId });
    const { get, set } = makeRoutedStore([root]);

    await advanceScoutTree(set, get)(SID, root.id, mixedSplitText);

    expect(hoisted.insertArgs).toHaveLength(2);
    expect(hoisted.insertArgs[0]?.modelOverride).toBe('opus-5.5');
    expect(hoisted.insertArgs[1]?.modelOverride).toBe('haiku-5.5');
    const first = hoisted.insertArgs[0]?.routingDecision as {
      readonly selected: { readonly provider: string; readonly model: string };
      readonly source: string;
    };
    expect(first.source).toBe('agent');
    expect(first.selected.provider).toBe('anthropic');
  });

  it('depth-two grandchildren are routed independently and cannot split again', async () => {
    const root = scoutAgent({ id: 'gp' as AgentId });
    const mid = scoutAgent({ id: 'mid' as AgentId, parentAgentId: 'gp' as AgentId });
    const { get, set } = makeRoutedStore([root, mid]);

    await advanceScoutTree(set, get)(SID, mid.id, mixedSplitText);

    expect(hoisted.insertArgs).toHaveLength(2);
    expect(hoisted.insertArgs[0]?.modelOverride).toBe('opus-5.5');
    expect(hoisted.insertArgs[1]?.modelOverride).toBe('haiku-5.5');

    const leaf = scoutAgent({ id: 'leaf' as AgentId, parentAgentId: 'mid' as AgentId });
    const deeper = makeRoutedStore([root, mid, leaf]);
    hoisted.insertArgs.length = 0;

    await advanceScoutTree(deeper.set, deeper.get)(SID, leaf.id, mixedSplitText);

    expect(hoisted.insertArgs).toHaveLength(0);
  });

  it('rerender or repeated completion does not duplicate children', async () => {
    const root = scoutAgent({ id: 'retry-root' as AgentId });
    const existingChild = scoutAgent({
      id: 'existing-child' as AgentId,
      ordinal: 1,
      parentAgentId: 'retry-root' as AgentId,
    });
    const { get, set } = makeRoutedStore([root, existingChild]);

    await advanceScoutTree(set, get)(SID, root.id, mixedSplitText);

    expect(hoisted.insertArgs).toHaveLength(0);
  });
});
