import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCapabilities } from '@goodboy/core/providers';
import {
  insertAgent,
  insertOpenQuestion,
  insertTurnEventsBatch,
  listAgentsForSessions,
  upsertWorkflow,
} from '@goodboy/db';
import {
  brandId,
  type IsoDateTime,
  type OpenQuestionId,
  type ProviderId,
  type ProviderRunId,
  type StepId,
  type TurnEvent,
  type Workflow,
} from '@goodboy/types';
import { aWorkflowRun, anAgent, nextAgentId, nextWorkflowId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  STORY_NOW,
  buildStorySession,
  buildStoryWorkspace,
  emptyTurnStream,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from './storyHarness';
import { prepareArtifactEvidence } from '../features/artifacts/prepareArtifactEvidence';
import { transcriptOf } from '../features/companion/actions/transcriptOf';
import { RESTART_RESUME_PROMPT } from './slices/turn/planRestartResume';
import { reattachLiveTurn } from './slices/turn/reattachLiveTurn';
import { seedStoredTurns, type SeededTurns } from '../test/seedStoredTurns';

const live = vi.hoisted((): { events: TurnEvent[] } => ({ events: [] }));

vi.mock('@tauri-apps/api/core', async () => (await import('./storyHarness')).tauriCoreModuleMock());
vi.mock('@tauri-apps/api/event', async () =>
  (await import('./storyHarness')).tauriEventModuleMock(),
);
vi.mock('../shared/lib/db', async () => (await import('./storyHarness')).sqliteDbLibModuleMock());
vi.mock('../features/chat/turn', async () => ({
  ...(await import('./storyHarness')).turnModuleMock(),
  attachTurn: async function* attached(): AsyncIterable<TurnEvent> {
    yield* live.events;
  },
}));
vi.mock('../features/permissions/permissions', async () =>
  (await import('./storyHarness')).permissionsModuleMock(),
);
vi.mock('../features/providers/providers', async () =>
  (await import('./storyHarness')).providersModuleMock(),
);
vi.mock('../features/providers/routing', async () =>
  (await import('./storyHarness')).routingModuleMock(),
);
vi.mock('../features/budget/budget', async () =>
  (await import('./storyHarness')).budgetModuleMock(),
);
vi.mock('../features/worktree/worktree', async () =>
  (await import('./storyHarness')).worktreeModuleMock(),
);
vi.mock('../shared/lib/repo', async () => (await import('./storyHarness')).repoModuleMock());
vi.mock('../features/plans/plans', async () => (await import('./storyHarness')).plansModuleMock());

const STORED_ROWS = 120;
const FIRST_PAGE_ROWS = 50;
const FIRST_REQUEST = 'user: Reconcile settlement batch 0 for Northwind in ledger-core';
const LONG_TURN_ROWS = 60;
const LAST_REQUEST = 'Close the Cascadia export';
const QUESTION_ID = brandId<OpenQuestionId>({ value: 'question-settlement-alias' });
const QUESTION = 'Keep the legacy settlement route as an alias?';

type LiveParams = {
  readonly label: string;
};

type OnReadParams = {
  readonly nth: number;
  readonly run: () => Promise<void>;
};

let useAppStore: StoryStore;
let seeded: SeededTurns;

const liveEvent = ({ label }: LiveParams): TurnEvent => ({
  kind: 'assistant_text',
  runId: seeded.runId,
  delta: label,
  at: STORY_NOW,
});

const beforeTranscriptRead = ({ nth, run }: OnReadParams): void => {
  const db = storySqlite();
  const select = db.select.bind(db);
  let reads = 0;
  vi.spyOn(db, 'select').mockImplementation(async (sql, params) => {
    if (sql.startsWith('SELECT * FROM turn_events WHERE agent_id')) {
      reads += 1;
      if (reads === nth) {
        await run();
      }
    }
    return select(sql, params);
  });
};

const transcript = () => useAppStore.getState().transcripts[seeded.agentId] ?? [];

const open = () => useAppStore.getState().selectAgent(seeded.sessionId, seeded.agentId);

const reattach = () =>
  reattachLiveTurn({
    set: useAppStore.setState,
    get: useAppStore.getState,
    runId: seeded.runId,
    cursor: {
      seq: 4,
      index: 0,
      owner: {
        agentId: seeded.agentId,
        sessionId: seeded.sessionId,
        workspaceId: seeded.workspaceId,
        workflowRunId: null,
        stepRole: 'implementer',
        provider: 'codex',
        model: 'gpt-6-astra',
        effort: null,
        route: null,
        startedAt: STORY_NOW,
        workingDir: '/tmp/goodboy-root/harborline',
        mountId: null,
      },
    },
  });

const MODELS = {
  anthropic: 'claude-sonnet-5',
  codex: 'gpt-6-astra',
} satisfies Partial<Record<ProviderId, string>>;

type RunOnParams = {
  readonly provider: keyof typeof MODELS;
};

type ConnectParams = {
  readonly providers: ReadonlyArray<ProviderId>;
};

const connect = ({ providers }: ConnectParams): void =>
  useAppStore.setState({
    providers: providers.map((id) => ({
      id,
      binary: id,
      capabilities: getCapabilities({ id }),
      connection: 'connected' as const,
      version: null,
      identity: null,
      label: id,
      error: null,
      docsUrl: '',
    })),
    authResults: Object.fromEntries(
      providers.map((id) => [id, { state: 'connected' as const, identity: 'test' }]),
    ),
  });

const runOn = async ({ provider }: RunOnParams): Promise<void> => {
  connect({ providers: [provider] });
  const routing = await import('../features/providers/routing');
  vi.mocked(routing.resolveProviderForTurn).mockResolvedValue({
    selectedProvider: provider,
    selectedModel: MODELS[provider],
    reason: 'preferred',
    fallbackUsed: false,
  });
};

const storeLongTurn = (): Promise<void> =>
  insertTurnEventsBatch(
    storySqlite(),
    [
      { kind: 'user_text' as const, runId: seeded.runId, text: LAST_REQUEST, at: STORY_NOW },
      ...Array.from({ length: LONG_TURN_ROWS }, (_, index) =>
        liveEvent({ label: `Cascadia row ${index}. ` }),
      ),
    ].map((event, index) => ({
      id: `long-turn-${index}`,
      sessionId: seeded.sessionId,
      agentId: seeded.agentId,
      event,
    })),
  );

const PLAN_STEP = brandId<StepId>({ value: 'step-plan-ledger' });
const BUILD_STEP = brandId<StepId>({ value: 'step-build-ledger' });
const PLAN_SUMMARY = 'Settle the Northwind batches before the Cascadia export.';

const putAgentOnSecondStep = async (): Promise<void> => {
  const db = storySqlite();
  const workflowId = nextWorkflowId();
  const workflow: Workflow = {
    id: workflowId,
    workspaceId: seeded.workspaceId,
    name: 'Settle the ledger',
    description: '',
    steps: [
      { id: PLAN_STEP, workflowId, ordinal: 0, name: 'Plan', promptPrefix: '' },
      { id: BUILD_STEP, workflowId, ordinal: 1, name: 'Build', promptPrefix: '' },
    ],
    createdAt: STORY_NOW,
    updatedAt: STORY_NOW,
  };
  await upsertWorkflow(db, workflow);
  const run = aWorkflowRun({ workflowId, currentStep: 1 });
  await db.execute(
    'INSERT INTO session_workflows (workflow_run_id, session_id, workflow_id, ordinal, created_at) VALUES (?, ?, ?, 0, 0)',
    [run.id, seeded.sessionId, workflowId],
  );
  await insertAgent(db, {
    id: nextAgentId(),
    sessionId: seeded.sessionId,
    ordinal: 0,
    name: 'Plan',
    status: 'completed',
    stepId: PLAN_STEP,
    workflowRunId: run.id,
    outputSummary: PLAN_SUMMARY,
  });
  await db.execute('UPDATE agents SET step_id = ?, workflow_run_id = ? WHERE id = ?', [
    BUILD_STEP,
    run.id,
    seeded.agentId,
  ]);
  const agents = await listAgentsForSessions(db, [seeded.sessionId]);
  useAppStore.setState((state) => ({
    phaseTemplates: { [seeded.workspaceId]: [workflow] },
    sessions: state.sessions.map((session) => ({ ...session, workflowRuns: [run] })),
    sessionPhaseRuns: { [seeded.sessionId]: agents.get(seeded.sessionId) ?? [] },
  }));
};

const sessionSummaryAsk = (): string =>
  JSON.stringify(
    storySpies.tauriInvoke.mock.calls.filter((call) =>
      JSON.stringify(call).includes('"userMessage":"Current slot values:'),
    ),
  );

const sentPrompt = (): string => JSON.stringify(storySpies.runTurn.mock.calls[0] ?? []);

const occurrencesOf = ({ label }: LiveParams): number => sentPrompt().split(label).length - 1;

const send = ({ label }: LiveParams) =>
  useAppStore
    .getState()
    .sendTurn({ sessionId: seeded.sessionId, agentId: seeded.agentId, content: label });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  live.events = [];
  stubStoryInvoke({ workspaces_with_unread: [] });
  storySpies.scratchDirPrepare.mockResolvedValue('/tmp/goodboy-root/scratch/harborline');
  storySpies.runTurn.mockImplementation(() => emptyTurnStream());
  seeded = await seedStoredTurns({ rowCount: STORED_ROWS });
  const workspace = buildStoryWorkspace({
    id: seeded.workspaceId,
    name: 'Harborline',
    slug: 'harborline',
  });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: seeded.workspaceId,
    projects: [],
    archivedSessions: {},
    sessions: [
      buildStorySession({
        id: seeded.sessionId,
        workspaceId: seeded.workspaceId,
        goal: 'Settle the Northwind batches',
      }),
    ],
    sessionPhaseRuns: {
      [seeded.sessionId]: [
        anAgent({ id: seeded.agentId, sessionId: seeded.sessionId, status: 'completed' }),
      ],
    },
    selectedAgentId: {},
    transcripts: {},
  });
  await runOn({ provider: 'codex' });
});

describe('the prompt of a provider that keeps no history', () => {
  it('carries the stored turns when an answer goes out after a restart, with the chat never opened', async () => {
    await insertOpenQuestion(storySqlite(), {
      id: QUESTION_ID,
      sessionId: seeded.sessionId,
      text: QUESTION,
      suggestedAnswers: [],
      isBlocking: true,
      createdByAgentId: seeded.agentId,
    });
    await useAppStore.getState().loadSessionOpenQuestions(seeded.sessionId);

    await useAppStore
      .getState()
      .answerOpenQuestions(
        seeded.sessionId,
        [{ id: QUESTION_ID, text: QUESTION, answer: 'Keep it' }],
        null,
      );

    expect(storySpies.runTurn).toHaveBeenCalledTimes(1);
    expect(sentPrompt()).toContain('Keep it');
    expect(sentPrompt()).toContain(FIRST_REQUEST);
  });

  it('carries the first request, and each turn once and in order, while only the first page is read', async () => {
    const held = new Promise<void>(() => undefined);
    beforeTranscriptRead({ nth: 2, run: () => held });
    await open();
    expect(transcript()).toHaveLength(FIRST_PAGE_ROWS);

    await send({ label: 'Close the Cascadia export' });

    expect(sentPrompt()).toContain(FIRST_REQUEST);
    expect(occurrencesOf({ label: 'settlement batch 118 for Northwind' })).toBe(1);
    expect(sentPrompt().indexOf('settlement batch 118 for Northwind')).toBeLessThan(
      sentPrompt().lastIndexOf('user: Close the Cascadia export'),
    );
  });

  it('carries the stored turns when a re-attached run wrote the only rows in memory', async () => {
    live.events = [liveEvent({ label: 'live-one' })];
    await reattach();

    await send({ label: 'Close the Cascadia export' });

    expect(sentPrompt()).toContain(FIRST_REQUEST);
    expect(occurrencesOf({ label: 'live-one' })).toBe(1);
  });

  it('starts no run when the stored turns cannot be read', async () => {
    beforeTranscriptRead({ nth: 1, run: () => Promise.reject(new Error('database is locked')) });

    await expect(send({ label: 'Close the Cascadia export' })).rejects.toThrow(
      'database is locked',
    );

    expect(storySpies.runTurn).not.toHaveBeenCalled();
  });
});

describe('a chat that moves to a provider with a session of its own', () => {
  it('carries the stored turns after a restart, with the chat never opened', async () => {
    await runOn({ provider: 'anthropic' });

    await send({ label: LAST_REQUEST });

    expect(storySpies.runTurn.mock.calls[0]?.[0]).toMatchObject({ provider: 'anthropic' });
    expect(sentPrompt()).toContain(FIRST_REQUEST);
    expect(occurrencesOf({ label: 'settlement batch 118 for Northwind' })).toBe(1);
    expect(sentPrompt()).not.toContain(`user: ${LAST_REQUEST}`);
  });

  it('reads no stored turns when it resumes its own session', async () => {
    await runOn({ provider: 'anthropic' });
    await storySqlite().execute(
      'UPDATE agents SET provider_session_id = ?, provider_session_provider_id = ? WHERE id = ?',
      ['claude-session', 'anthropic', seeded.agentId],
    );
    beforeTranscriptRead({ nth: 1, run: () => Promise.reject(new Error('database is locked')) });

    await send({ label: LAST_REQUEST });

    expect(storySpies.runTurn.mock.calls[0]?.[0]).toMatchObject({
      resumeSessionId: 'claude-session',
    });
    expect(sentPrompt()).not.toContain(FIRST_REQUEST);
  });
});

describe('a transcript that holds only its last rows', () => {
  it('ends complete when the same agent is picked again during the full read', async () => {
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    beforeTranscriptRead({ nth: 2, run: () => held });
    await open();
    expect(transcript()).toHaveLength(FIRST_PAGE_ROWS);

    await open();
    release();

    await vi.waitFor(() => expect(transcript()).toHaveLength(STORED_ROWS));
  });

  it('reports a failed full read, and the next pick of the agent reads it again', async () => {
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ reportError });
    beforeTranscriptRead({ nth: 2, run: () => Promise.reject(new Error('database is locked')) });
    await open();
    await vi.waitFor(() => expect(reportError).toHaveBeenCalledTimes(1));
    expect(transcript()).toHaveLength(FIRST_PAGE_ROWS);

    await open();

    await vi.waitFor(() => expect(transcript()).toHaveLength(STORED_ROWS));
  });

  it('reads the stored turns when a re-attached run wrote first', async () => {
    live.events = [liveEvent({ label: 'live-one' })];
    await reattach();
    expect(transcript().length).toBeLessThan(FIRST_PAGE_ROWS);

    await open();

    await vi.waitFor(() => expect(transcript().length).toBeGreaterThanOrEqual(STORED_ROWS + 1));
    const events = transcript();
    expect(events[0]).toMatchObject({ kind: 'user_text' });
    expect(
      events.filter((event) => event.kind === 'assistant_text' && event.delta === 'live-one'),
    ).toHaveLength(1);
  });

  it('holds the whole chat once the permission state of the agent was read again', async () => {
    live.events = [liveEvent({ label: 'live-one' })];
    await reattach();
    expect(useAppStore.getState().transcriptGaps[seeded.agentId]).toBe('unread');
    useAppStore.setState({
      agentTurnState: {
        [seeded.agentId]: { kind: 'blocked', runId: seeded.runId, blockedAt: STORY_NOW },
      },
    });

    await useAppStore
      .getState()
      .refreshAgentAsks({ sessionId: seeded.sessionId, agentId: seeded.agentId });

    expect(transcript().length).toBeGreaterThanOrEqual(STORED_ROWS);
    expect(useAppStore.getState().transcriptGaps[seeded.agentId]).toBeUndefined();
  });

  it('gives the phone the stored turns when a re-attached run wrote first', async () => {
    live.events = [liveEvent({ label: 'live-one' })];
    await reattach();

    const page = await transcriptOf({
      query: {
        workspaceId: seeded.workspaceId,
        sessionId: seeded.sessionId,
        agentId: seeded.agentId,
        beforeEntryId: null,
        limit: 20,
      },
      getStore: useAppStore.getState,
    });

    expect(page?.entries).toHaveLength(20);
    expect(page?.hasEarlier).toBe(true);
  });

  it('reads the rest when one of the last rows cannot be parsed', async () => {
    await storySqlite().execute('UPDATE turn_events SET payload = ? WHERE id = ?', [
      '{}',
      `${seeded.agentId}-event-${STORED_ROWS - 1}`,
    ]);

    await open();

    await vi.waitFor(() => expect(transcript()).toHaveLength(STORED_ROWS - 1));
  });
});

describe('a report or a wireframe made with the chats never opened', () => {
  const choiceOf = ({ kind }: { readonly kind: 'report' | 'wireframe' }) =>
    kind === 'report'
      ? ({ kind, reportType: 'session-summary' } as const)
      : ({ kind, fidelity: 'low', target: 'both' } as const);

  const evidenceOf = async (
    choice:
      | { readonly kind: 'report'; readonly reportType: 'session-summary' }
      | { readonly kind: 'wireframe'; readonly fidelity: 'low'; readonly target: 'both' },
  ): Promise<string> => {
    const session = useAppStore.getState().sessions[0];
    if (session === undefined) {
      throw new Error('no session');
    }
    const prepared = await prepareArtifactEvidence({
      get: useAppStore.getState,
      session,
      workflowRunId: null,
      brief: null,
      attachments: [],
      mountIds: [],
      executingAgentId: null,
      ...choice,
    });
    return prepared.text;
  };

  it('quotes the last reply of an agent after a restart', async () => {
    const lastReply = `Batch ${STORED_ROWS - 1} matches the payments-api export.`;

    await expect(evidenceOf({ kind: 'report', reportType: 'session-summary' })).resolves.toContain(
      lastReply,
    );
    await expect(
      evidenceOf({ kind: 'wireframe', fidelity: 'low', target: 'both' }),
    ).resolves.toContain(lastReply);
  });

  it('quotes the words an agent has just written, before they reach the store', async () => {
    await open();
    await vi.waitFor(() => expect(transcript()).toHaveLength(STORED_ROWS));
    const words = 'The Cascadia export is closed.';
    for (const label of ['Almost there. ', words]) {
      useAppStore
        .getState()
        .appendTurnEvent(seeded.agentId, seeded.sessionId, liveEvent({ label }));
    }
    expect(JSON.stringify(transcript())).not.toContain(words);

    await expect(evidenceOf({ kind: 'report', reportType: 'session-summary' })).resolves.toContain(
      words,
    );
  });

  it.each(['report', 'wireframe'] as const)(
    'quotes in a %s a pending agent whose output is only stored',
    async (kind) => {
      useAppStore.setState({
        sessionPhaseRuns: {
          [seeded.sessionId]: [
            anAgent({ id: seeded.agentId, sessionId: seeded.sessionId, status: 'pending' }),
          ],
        },
      });

      await expect(evidenceOf(choiceOf({ kind }))).resolves.toContain(
        `Batch ${STORED_ROWS - 1} matches the payments-api export.`,
      );
    },
  );

  it.each([
    { kind: 'report', quoted: 12 },
    { kind: 'wireframe', quoted: 8 },
  ] as const)('reads for a $kind only the $quoted agents it quotes', async ({ kind, quoted }) => {
    const older = anAgent({
      id: nextAgentId(),
      sessionId: seeded.sessionId,
      status: 'completed',
      ordinal: 0,
    });
    const others = Array.from({ length: quoted - 1 }, (_, index) =>
      anAgent({
        id: nextAgentId(),
        sessionId: seeded.sessionId,
        status: 'completed',
        ordinal: index + 1,
      }),
    );
    const newest = anAgent({
      id: seeded.agentId,
      sessionId: seeded.sessionId,
      status: 'completed',
      ordinal: quoted,
    });
    useAppStore.setState({
      sessionPhaseRuns: { [seeded.sessionId]: [older, ...others, newest] },
    });
    const db = storySqlite();
    const select = db.select.bind(db);
    vi.spyOn(db, 'select').mockImplementation(async (sql, params) => {
      if (sql.includes('FROM turn_events') && params?.includes(older.id) === true) {
        throw new Error('database is locked');
      }
      return select(sql, params);
    });

    await expect(evidenceOf(choiceOf({ kind }))).resolves.toContain(
      `Batch ${STORED_ROWS - 1} matches the payments-api export.`,
    );
  });

  it('is not made when the stored turns cannot be read', async () => {
    beforeTranscriptRead({ nth: 1, run: () => Promise.reject(new Error('database is locked')) });

    await expect(evidenceOf({ kind: 'report', reportType: 'session-summary' })).rejects.toThrow(
      'database is locked',
    );
  });
});

describe('a turn that reads the chat before it was loaded', () => {
  it('resumes after a restart a turn longer than the first page', async () => {
    await storeLongTurn();
    useAppStore.setState({
      sessionPhaseRuns: {
        [seeded.sessionId]: [
          anAgent({
            id: seeded.agentId,
            sessionId: seeded.sessionId,
            status: 'stopped',
            stoppedBy: 'app',
            providerSessionProviderId: 'codex',
            runId: seeded.runId,
          }),
        ],
      },
    });

    await useAppStore
      .getState()
      .continueStoppedAgent({ sessionId: seeded.sessionId, agentId: seeded.agentId });

    expect(storySpies.runTurn).toHaveBeenCalledTimes(1);
    expect(sentPrompt()).toContain(RESTART_RESUME_PROMPT);
  });

  it('hands a step its predecessors only once, on its first turn', async () => {
    await putAgentOnSecondStep();

    await send({ label: 'Add the settlement fee' });

    expect(storySpies.runTurn).toHaveBeenCalledTimes(1);
    expect(transcript().filter((event) => event.kind === 'step_transition')).toEqual([]);
    expect(sentPrompt()).not.toContain(PLAN_SUMMARY);
  });

  it('hands a step its predecessors once on a provider with a session of its own', async () => {
    await putAgentOnSecondStep();
    await storySqlite().execute('DELETE FROM turn_events');
    await runOn({ provider: 'anthropic' });

    await send({ label: 'Add the settlement fee' });

    expect(storySpies.runTurn.mock.calls[0]?.[0]).toMatchObject({ provider: 'anthropic' });
    expect(occurrencesOf({ label: PLAN_SUMMARY })).toBe(1);
  });

  it.each(['copilot', 'codex'] as const)(
    'hands a step its predecessors again when its first turn moves to %s after a few words',
    async (next) => {
      await putAgentOnSecondStep();
      await storySqlite().execute('DELETE FROM turn_events');
      connect({ providers: ['anthropic', next] });
      const routing = await import('../features/providers/routing');
      vi.mocked(routing.resolveProviderForTurn).mockImplementation(async ({ turnOverride }) => ({
        selectedProvider: turnOverride?.providerId ?? 'anthropic',
        selectedModel: turnOverride?.model ?? MODELS.anthropic,
        reason: 'preferred',
        fallbackUsed: false,
      }));
      storySpies.runTurn.mockImplementationOnce(async function* ({
        runId,
      }: {
        readonly runId: ProviderRunId;
      }) {
        yield {
          kind: 'assistant_text',
          runId,
          delta: 'I start with the fee.',
          at: brandId<IsoDateTime>({ value: new Date().toISOString() }),
        };
        throw new Error("You've hit your usage limit. Try again at 3:10 PM.");
      });

      await send({ label: 'Add the settlement fee' });

      const spawns = storySpies.runTurn.mock.calls.map((call) => call[0]);
      expect(spawns.map((spawn) => spawn?.provider)).toEqual(['anthropic', next]);
      expect(spawns[1]?.prompt).toContain(PLAN_SUMMARY);
      expect(transcript().filter((event) => event.kind === 'step_transition')).toHaveLength(1);
    },
  );

  it('starts no step when the stored turns cannot be read', async () => {
    await putAgentOnSecondStep();
    beforeTranscriptRead({ nth: 1, run: () => Promise.reject(new Error('database is locked')) });

    await send({ label: 'Add the settlement fee' }).catch(() => undefined);

    expect(storySpies.runTurn).not.toHaveBeenCalled();
  });

  it('hands a step its predecessors on its first turn, with nothing stored', async () => {
    await putAgentOnSecondStep();
    await storySqlite().execute('DELETE FROM turn_events');

    await send({ label: 'Add the settlement fee' });

    expect(transcript().filter((event) => event.kind === 'step_transition')).toHaveLength(1);
    expect(sentPrompt()).toContain(PLAN_SUMMARY);
  });

  it('summarizes a re-attached run with the request it answers', async () => {
    live.events = [liveEvent({ label: 'The batches are settled.' })];

    await reattach();

    await vi.waitFor(() => expect(sessionSummaryAsk()).toContain('The batches are settled.'));
    expect(sessionSummaryAsk()).toContain('settlement batch 118 for Northwind');
  });
});

describe('the question a turn ends with', () => {
  afterEach(() => {
    vi.mocked(Date.now).mockRestore();
  });

  it('is later than its request, also when the clock of the Mac goes back during the turn', async () => {
    const clock = vi.spyOn(Date, 'now');
    storySpies.runTurn.mockImplementationOnce(async function* ({
      runId,
    }: {
      readonly runId: ProviderRunId;
    }) {
      yield {
        kind: 'assistant_text' as const,
        runId,
        delta: `Found it. <<ctx-question>>${QUESTION}<</ctx-question>>`,
        at: STORY_NOW,
      };
      clock.mockReturnValue(Date.parse(new Date().toISOString()) - 60_000);
    });

    await send({ label: LAST_REQUEST });

    const asked = (useAppStore.getState().sessionOpenQuestions[seeded.sessionId] ?? []).map(
      (question) => Date.parse(question.createdAt),
    );
    const requests = transcript().flatMap((event) =>
      event.kind === 'user_text' && event.text === LAST_REQUEST ? [Date.parse(event.at)] : [],
    );
    expect(asked).toHaveLength(1);
    expect(requests).toHaveLength(1);
    expect(asked[0]).toBeGreaterThan(requests[0] ?? Number.POSITIVE_INFINITY);
  });
});
