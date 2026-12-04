import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStoreModule,
  resetStorySpies,
  type StoryStore,
  type StoryStoreModule,
} from './storyHarness';
import type { SlotKey } from '@goodboy/core/context';
import { anAgent } from '@goodboy/types/testing';
import type {
  AgentId,
  ContextSlot,
  IsoDateTime,
  Session,
  SessionDecision,
  SessionId,
  WorkspaceId,
} from '@goodboy/types';

type SummarizerUpsert = { readonly key: SlotKey; readonly value: string };
let summarizerUpserts: ReadonlyArray<SummarizerUpsert> = [];
let summarizerDecisionOps: ReadonlyArray<unknown> = [];
let summarizerNewGoal: string | undefined;
let summarizeLeadCalls: Array<{
  readonly isLead?: boolean;
  readonly lockedKeys?: ReadonlyArray<SlotKey>;
  readonly lockedHeadings?: ReadonlyArray<string>;
  readonly turnSource?: string;
}> = [];
const summarizeSpy = vi.fn(() => new Promise<void>((resolve) => {}));

vi.mock('@goodboy/core/summarizer', async (importOriginal) => {
  const original = await importOriginal<typeof import('@goodboy/core/summarizer')>();
  return {
    ...original,
    Summarizer: class {
      summarize(input: {
        readonly turnInput: string;
        readonly turnOutput: string;
        readonly isLead?: boolean;
        readonly lockedKeys?: ReadonlyArray<SlotKey>;
        readonly lockedHeadings?: ReadonlyArray<string>;
        readonly turnSource?: string;
      }) {
        summarizeLeadCalls.push({
          ...(input.isLead !== undefined && { isLead: input.isLead }),
          ...(input.lockedKeys !== undefined && { lockedKeys: input.lockedKeys }),
          ...(input.lockedHeadings !== undefined && { lockedHeadings: input.lockedHeadings }),
          ...(input.turnSource !== undefined && { turnSource: input.turnSource }),
        });
        const upserts = summarizerUpserts;
        return summarizeSpy().then(() => ({
          delta: {
            upserts,
            decisionOps: summarizerDecisionOps,
            ...(summarizerNewGoal !== undefined && { newGoal: summarizerNewGoal }),
          },
          usage: { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0, estimatedCostUsd: 0 },
          model: 'claude-haiku-4-5',
        }));
      }
    },
  };
});

let dbSlots: ReadonlyArray<ContextSlot> = [];
let dbDecisions: ReadonlyArray<SessionDecision> = [];
const upsertContextSlotSpy = vi.fn(
  async (_database: unknown, _sessionId: SessionId, slot: ContextSlot, _author: string) => {
    dbSlots = [...dbSlots.filter((existing) => existing.key !== slot.key), slot];
  },
);

let dbSlotPrevious: Readonly<Record<string, string>> = {};
let dbSlotAuthors: Readonly<Record<string, 'user' | 'summarizer'>> = {};
const listContextSlotHistorySpy = vi.fn(
  async (_database: unknown, _sessionId: SessionId, key: string) =>
    dbSlotAuthors[key] === undefined
      ? []
      : [{ id: 'h1', key, value: dbSlotPrevious[key] ?? '', author: dbSlotAuthors[key] }],
);

vi.mock('@goodboy/db', async () =>
  (await import('./storyHarness')).dbModuleMock({
    listContextSlotsForSession: vi.fn(async () => dbSlots),
    listContextSlotHistory: listContextSlotHistorySpy,
    upsertContextSlot: upsertContextSlotSpy,
    listSessionDecisions: vi.fn(async () => dbDecisions),
    saveSessionDecisions: vi.fn(
      async ({ decisions }: { readonly decisions: ReadonlyArray<SessionDecision> }) => {
        const touched = new Map(decisions.map((row) => [row.number, row]));
        const kept = dbDecisions.filter((row) => !touched.has(row.number));
        dbDecisions = [...kept, ...touched.values()].sort((a, b) => a.number - b.number);
      },
    ),
  }),
);

vi.mock('@tauri-apps/api/core', async () => (await import('./storyHarness')).tauriCoreModuleMock());
vi.mock('@tauri-apps/api/event', async () =>
  (await import('./storyHarness')).tauriEventModuleMock(),
);
vi.mock('../shared/lib/db', async () => (await import('./storyHarness')).dbLibModuleMock());
vi.mock('../features/chat/turn', async () => (await import('./storyHarness')).turnModuleMock());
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
vi.mock('../features/workflows/workflows', async () =>
  (await import('./storyHarness')).workflowsModuleMock(),
);
vi.mock('../features/worktree/worktree', async () =>
  (await import('./storyHarness')).worktreeModuleMock(),
);
vi.mock('../shared/lib/repo', async () => (await import('./storyHarness')).repoModuleMock());
vi.mock('../features/plans/plans', async () => (await import('./storyHarness')).plansModuleMock());

const SESSION_ID = 'task-queue-test' as SessionId;
const WORKSPACE_ID = 'ws-1' as WorkspaceId;
const LEAD = anAgent({ id: 'agent-lead' as AgentId, sessionId: SESSION_ID, kind: 'auto' });
const NOW: IsoDateTime = '2026-05-10T00:00:00.000Z' as IsoDateTime;

function buildSession(): Session {
  return {
    id: SESSION_ID,
    workspaceId: WORKSPACE_ID,
    goal: 'test queue',
    state: { kind: 'idle', lastActivityAt: NOW },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: false },
    permissionMode: 'bypassPermissions' as const,
    autoRun: false,
    titleUserEdited: false,
    workflowRuns: [],
    createdAt: NOW,
    updatedAt: NOW,
  };
}

let storeModule: StoryStoreModule;
let useAppStore: StoryStore;

beforeAll(async () => {
  storeModule = await importStoreModule();
  useAppStore = storeModule.useAppStore;
}, STORE_IMPORT_TIMEOUT_MS);

describe('summarizer queue, Lead notes', () => {
  beforeEach(() => {
    resetStorySpies();
    summarizeSpy.mockReset();
    summarizerUpserts = [];
    summarizerDecisionOps = [];
    dbDecisions = [];
    summarizerNewGoal = undefined;
    summarizeLeadCalls = [];
    dbSlotAuthors = {};
    dbSlotPrevious = {};
    dbSlots = [];
    upsertContextSlotSpy.mockClear();
    summarizeSpy.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('writes Lead notes: asks with the Lead prompt, keeps a slot you edited and records a new goal', async () => {
    summarizerUpserts = [
      { key: 'goal', value: 'summarized goal' },
      { key: 'open_questions', value: '- summarized question' },
    ];
    summarizerNewGoal = 'Add invoices to Harborline.';
    dbSlotAuthors = { goal: 'user' };
    dbSlots = [
      { key: 'goal', value: 'my own goal', enabled: true },
      { key: 'open_questions', value: '- original question', enabled: true },
    ];
    const { enqueueSummarizer, summarizerQueues: queues } =
      await import('./slices/turn/turnHelpers');
    queues.clear();
    useAppStore.setState({
      sessions: [buildSession()],
      sessionSlots: { [SESSION_ID]: dbSlots },
      sessionPhaseRuns: {
        [SESSION_ID]: [LEAD],
      },
      summarizerStatus: {},
      summarizerRounds: {},
      summarizerPending: {},
    });

    enqueueSummarizer({
      set: useAppStore.setState,
      get: useAppStore.getState,
      sessionId: SESSION_ID,
      turnInput: 'turn input',
      turnOutput: 'turn output',
      workingDir: null,
      leadSource: 'user',
    });
    await vi.waitFor(() => expect(queues.has(SESSION_ID)).toBe(false));

    expect(summarizeLeadCalls[0]).toEqual({
      isLead: true,
      lockedKeys: ['goal'],
      lockedHeadings: [],
      turnSource: 'user',
    });
    expect(upsertContextSlotSpy).toHaveBeenCalledTimes(1);
    expect(upsertContextSlotSpy.mock.calls[0]?.[2]).toMatchObject({ key: 'open_questions' });
    expect(useAppStore.getState().sessionSlots[SESSION_ID]).toContainEqual({
      key: 'goal',
      value: 'my own goal',
      enabled: true,
    });
    expect(useAppStore.getState().summarizerRounds[SESSION_ID]).toMatchObject({
      newGoal: 'Add invoices to Harborline.',
    });
  });

  it('does not move the goal in the pass that offers a new Lead', async () => {
    summarizerUpserts = [{ key: 'goal', value: 'the new goal rewritten into the old one' }];
    summarizerNewGoal = 'Add invoices to Harborline.';
    dbSlots = [{ key: 'goal', value: 'Pause a subscription in payments-api', enabled: true }];
    const { enqueueSummarizer, summarizerQueues: queues } =
      await import('./slices/turn/turnHelpers');
    queues.clear();
    useAppStore.setState({
      sessions: [buildSession()],
      sessionSlots: { [SESSION_ID]: dbSlots },
      sessionPhaseRuns: { [SESSION_ID]: [LEAD] },
      summarizerStatus: {},
      summarizerRounds: {},
      summarizerPending: {},
    });

    enqueueSummarizer({
      set: useAppStore.setState,
      get: useAppStore.getState,
      sessionId: SESSION_ID,
      turnInput: 'start something else',
      turnOutput: 'turn output',
      workingDir: null,
      leadSource: 'user',
    });
    await vi.waitFor(() => expect(queues.has(SESSION_ID)).toBe(false));

    expect(upsertContextSlotSpy).not.toHaveBeenCalled();
    expect(useAppStore.getState().summarizerRounds[SESSION_ID]?.newGoal).toBe(
      'Add invoices to Harborline.',
    );
  });

  it('records no new goal on a turn an agent or the Lead wrote', async () => {
    summarizerNewGoal = 'Find where MAX_RETRIES is read.';
    dbSlots = [{ key: 'goal', value: 'Pause a subscription in payments-api', enabled: true }];
    const { enqueueSummarizer, summarizerQueues: queues } =
      await import('./slices/turn/turnHelpers');
    queues.clear();
    useAppStore.setState({
      sessions: [buildSession()],
      sessionSlots: { [SESSION_ID]: dbSlots },
      sessionPhaseRuns: { [SESSION_ID]: [LEAD] },
      summarizerStatus: {},
      summarizerRounds: {},
      summarizerPending: {},
    });

    enqueueSummarizer({
      set: useAppStore.setState,
      get: useAppStore.getState,
      sessionId: SESSION_ID,
      turnInput: 'Find where MAX_RETRIES is read.',
      turnOutput: 'turn output',
      workingDir: null,
      leadSource: 'agent',
    });
    await vi.waitFor(() => expect(queues.has(SESSION_ID)).toBe(false));

    expect(summarizeLeadCalls[0]?.turnSource).toBe('agent');
    expect(useAppStore.getState().summarizerRounds[SESSION_ID]?.newGoal).toBeUndefined();
  });

  it('keeps the Constraints you edited and still updates What failed', async () => {
    const mine = '#### Constraints\n- mine\n\n#### Failed\n- old';
    summarizerUpserts = [
      {
        key: 'last_output_summary',
        value: '#### Constraints\n- rewritten\n\n#### Failed\n- old\n- new lesson',
      },
    ];
    dbSlotAuthors = { last_output_summary: 'user' };
    dbSlotPrevious = { last_output_summary: '#### Constraints\n- a\n\n#### Failed\n- old' };
    dbSlots = [{ key: 'last_output_summary', value: mine, enabled: true }];
    const { enqueueSummarizer, summarizerQueues: queues } =
      await import('./slices/turn/turnHelpers');
    queues.clear();
    useAppStore.setState({
      sessions: [buildSession()],
      sessionSlots: { [SESSION_ID]: dbSlots },
      sessionPhaseRuns: { [SESSION_ID]: [LEAD] },
      summarizerStatus: {},
      summarizerRounds: {},
      summarizerPending: {},
    });

    enqueueSummarizer({
      set: useAppStore.setState,
      get: useAppStore.getState,
      sessionId: SESSION_ID,
      turnInput: 'turn input',
      turnOutput: 'turn output',
      workingDir: null,
      leadSource: 'user',
    });
    await vi.waitFor(() => expect(queues.has(SESSION_ID)).toBe(false));

    expect(summarizeLeadCalls[0]?.lockedHeadings).toEqual(['Constraints']);
    expect(upsertContextSlotSpy.mock.calls[0]?.[2]).toMatchObject({
      key: 'last_output_summary',
      value: '#### Constraints\n- mine\n\n#### Failed\n- old\n- new lesson',
    });
  });

  it('keeps a Constraints lock that is stored, with no history left to infer it from', async () => {
    const mine = '#### Constraints\n- mine\n\n#### Failed\n- old';
    summarizerUpserts = [
      {
        key: 'last_output_summary',
        value: '#### Constraints\n- rewritten\n\n#### Failed\n- old\n- new lesson',
      },
    ];
    dbSlots = [
      { key: 'last_output_summary', value: mine, enabled: true },
      { key: 'lead_locked_headings', value: 'Constraints', enabled: true },
    ];
    const { enqueueSummarizer, summarizerQueues: queues } =
      await import('./slices/turn/turnHelpers');
    queues.clear();
    useAppStore.setState({
      sessions: [buildSession()],
      sessionSlots: { [SESSION_ID]: dbSlots },
      sessionPhaseRuns: { [SESSION_ID]: [LEAD] },
      summarizerStatus: {},
      summarizerRounds: {},
      summarizerPending: {},
    });

    enqueueSummarizer({
      set: useAppStore.setState,
      get: useAppStore.getState,
      sessionId: SESSION_ID,
      turnInput: 'turn input',
      turnOutput: 'turn output',
      workingDir: null,
      leadSource: 'user',
    });
    await vi.waitFor(() => expect(queues.has(SESSION_ID)).toBe(false));

    expect(summarizeLeadCalls[0]?.lockedHeadings).toEqual(['Constraints']);
    expect(upsertContextSlotSpy.mock.calls[0]?.[2]).toMatchObject({
      key: 'last_output_summary',
      value: '#### Constraints\n- mine\n\n#### Failed\n- old\n- new lesson',
    });
  });

  it('keeps the user origin of a turn merged with an agent turn', async () => {
    const { mergeQueuedSummarizerEntries } = await import('./slices/turn/turnHelpers');

    const merged = mergeQueuedSummarizerEntries({
      entries: [
        {
          turnInput: 'Never touch ledger-core.',
          turnOutput: 'out a',
          workingDir: null,
          oversizeRetried: false,
          leadSource: 'user',
        },
        {
          turnInput: 'Scout 1 finished',
          turnOutput: 'out b',
          workingDir: null,
          oversizeRetried: false,
          leadSource: 'agent',
        },
      ],
    });

    expect(merged.leadSource).toBe('user');
    expect(merged.turnInput).toBe(
      'Turn 1 (user):\nNever touch ledger-core.\n\n---\n\nTurn 2 (agent):\nScout 1 finished',
    );
  });

  it('keeps newGoal when a user turn was merged with an agent turn', async () => {
    summarizerNewGoal = 'Add invoices to Harborline.';
    dbSlots = [{ key: 'goal', value: 'Pause a subscription in payments-api', enabled: true }];
    const {
      enqueueSummarizer,
      mergeQueuedSummarizerEntries,
      summarizerQueues: queues,
    } = await import('./slices/turn/turnHelpers');
    queues.clear();
    useAppStore.setState({
      sessions: [buildSession()],
      sessionSlots: { [SESSION_ID]: dbSlots },
      sessionPhaseRuns: { [SESSION_ID]: [LEAD] },
      summarizerStatus: {},
      summarizerRounds: {},
      summarizerPending: {},
    });
    const merged = mergeQueuedSummarizerEntries({
      entries: [
        {
          turnInput: 'start invoices',
          turnOutput: 'a',
          workingDir: null,
          oversizeRetried: false,
          leadSource: 'user',
        },
        {
          turnInput: 'Scout 1 finished',
          turnOutput: 'b',
          workingDir: null,
          oversizeRetried: false,
          leadSource: 'agent',
        },
      ],
    });

    enqueueSummarizer({
      set: useAppStore.setState,
      get: useAppStore.getState,
      sessionId: SESSION_ID,
      turnInput: merged.turnInput,
      turnOutput: merged.turnOutput,
      workingDir: null,
      ...(merged.leadSource !== undefined && { leadSource: merged.leadSource }),
    });
    await vi.waitFor(() => expect(queues.has(SESSION_ID)).toBe(false));

    expect(summarizeLeadCalls[0]?.turnSource).toBe('user');
    expect(useAppStore.getState().summarizerRounds[SESSION_ID]?.newGoal).toBe(
      'Add invoices to Harborline.',
    );
  });

  it('leaves a session without a Lead on the normal summary', async () => {
    summarizerUpserts = [{ key: 'goal', value: 'summarized goal' }];
    dbSlotAuthors = { goal: 'user' };
    dbSlots = [{ key: 'goal', value: 'original goal', enabled: true }];
    const { enqueueSummarizer, summarizerQueues: queues } =
      await import('./slices/turn/turnHelpers');
    queues.clear();
    useAppStore.setState({
      sessions: [buildSession()],
      sessionSlots: { [SESSION_ID]: dbSlots },
      sessionPhaseRuns: { [SESSION_ID]: [] },
      summarizerStatus: {},
      summarizerRounds: {},
      summarizerPending: {},
    });

    enqueueSummarizer({
      set: useAppStore.setState,
      get: useAppStore.getState,
      sessionId: SESSION_ID,
      turnInput: 'turn input',
      turnOutput: 'turn output',
      workingDir: null,
    });
    await vi.waitFor(() => expect(queues.has(SESSION_ID)).toBe(false));

    expect(summarizeLeadCalls[0]).toEqual({});
    expect(upsertContextSlotSpy).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().summarizerRounds[SESSION_ID]?.newGoal).toBeUndefined();
  });
});
