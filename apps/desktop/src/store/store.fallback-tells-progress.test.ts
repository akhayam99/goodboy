import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type MountId,
  type ProjectId,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
  type WorkspaceId,
} from '@goodboy/types';
import {
  assistantTurnStream,
  buildStoryAgent,
  buildStorySession,
  buildStoryWorkspace,
  connectedAnthropicState,
  emptyTurnStream,
  importStore,
  resetStorySpies,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from './storyHarness';
import { turnEventIds } from './slices/transcripts/turnEventIds';

vi.mock('@tauri-apps/api/core', async () => (await import('./storyHarness')).tauriCoreModuleMock());
vi.mock('@tauri-apps/api/event', async () =>
  (await import('./storyHarness')).tauriEventModuleMock(),
);
vi.mock('../shared/lib/db', async () => (await import('./storyHarness')).dbLibModuleMock());
vi.mock('@goodboy/db', async () => (await import('./storyHarness')).dbModuleMock());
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

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline-progress' });
const AGENT_ID = brandId<AgentId>({ value: 'agent-harborline-progress' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const EARLIER_RUN = brandId<ProviderRunId>({ value: 'run-earlier-turn' });
const NOW = brandId<IsoDateTime>({ value: '2026-07-30T00:00:00.000Z' });
const REQUEST = 'Comment on the issue, then fix the retry in payments-api';
const COMMENT = 'gh issue comment 41 --body "Looking into it"';
const USAGE_LIMIT = "You've hit your usage limit. Try again at 3:10 PM.";
const UNREACHABLE = '503 service unavailable';
const NOTICE = '## this request was already started';

type Spawned = Readonly<{ runId: ProviderRunId }>;

type FailingParams = Readonly<{
  message: string;
  eventsOf: (spawned: Spawned) => ReadonlyArray<TurnEvent>;
}>;

const failAfter = ({ message, eventsOf }: FailingParams) => {
  storySpies.runTurn.mockImplementationOnce(async function* (spawned: Spawned) {
    yield* eventsOf(spawned);
    throw new Error(message);
  });
};

const commented = ({ runId }: Spawned): ReadonlyArray<TurnEvent> => [
  {
    kind: 'tool_call_start',
    runId,
    toolUseId: `${runId}-comment`,
    toolName: 'Bash',
    input: { command: COMMENT },
    at: NOW,
  },
  {
    kind: 'tool_call_end',
    runId,
    toolUseId: `${runId}-comment`,
    output: 'ok',
    isError: false,
    at: NOW,
  },
];

const editing = ({ runId }: Spawned): ReadonlyArray<TurnEvent> => [
  { kind: 'assistant_text', runId, delta: 'I commented, now the retry.', at: NOW },
  {
    kind: 'tool_call_start',
    runId,
    toolUseId: `${runId}-edit`,
    toolName: 'Edit',
    input: { file_path: '/tmp/wt/src/retry.ts' },
    at: NOW,
  },
  { kind: 'file_edit', runId, path: '/tmp/wt/src/retry.ts', editType: 'modify', at: NOW },
];

let useAppStore: StoryStore;

const setup = () => {
  useAppStore.setState({
    sessions: [
      buildStorySession({
        id: SESSION_ID,
        workspaceId: WORKSPACE_ID,
        goal: 'steady retries',
        state: { kind: 'idle', lastActivityAt: NOW },
      }),
    ],
    projects: [],
    sessionWorktrees: { [SESSION_ID]: ['/tmp/wt'] },
    sessionProjectMounts: {
      [SESSION_ID]: [
        {
          projectId: brandId<ProjectId>({ value: 'project-payments' }),
          mountName: 'payments-api',
          worktreePath: '/tmp/wt',
          repoRoot: '/tmp/repo',
          branch: 'hl/retry',
          mountId: brandId<MountId>({ value: 'mount-payments' }),
          sessionId: SESSION_ID,
          lastWorktreePath: null,
          baseBranch: null,
          parallelIndex: 0,
          isAttached: true,
          diskState: 'present',
          revision: 0,
        },
      ],
    },
    sessionPhaseRuns: {
      [SESSION_ID]: [buildStoryAgent({ id: AGENT_ID, sessionId: SESSION_ID, name: 'agent 0' })],
    },
    selectedAgentId: { [SESSION_ID]: AGENT_ID },
    transcripts: { [AGENT_ID]: [] },
    agentRunHistory: {},
    agentEffortOverride: {},
    agentProviderOverride: {},
    agentModelOverride: {},
    providerCooldowns: {},
    providerStrikes: {},
    limitStops: {},
    workspaces: [buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'hl' })],
    ...connectedAnthropicState(),
  });
};

const connectCodex = () => {
  useAppStore.setState({
    authResults: {
      anthropic: { state: 'connected', identity: 'test' },
      codex: { state: 'connected', identity: 'test' },
    },
    providers: [
      ...connectedAnthropicState().providers,
      {
        id: 'codex',
        binary: 'codex',
        capabilities: { models: [] },
        connection: 'connected',
        version: '1.0.0',
        identity: 'test',
        label: 'Codex',
        error: null,
        docsUrl: '',
      },
    ],
  });
};

const send = () =>
  useAppStore.getState().sendTurn({ sessionId: SESSION_ID, agentId: AGENT_ID, content: REQUEST });

const spawns = () => storySpies.runTurn.mock.calls.map((call) => call[0]);

const promptOf = ({ attempt }: { readonly attempt: number }): string =>
  String(spawns()[attempt]?.prompt ?? '');

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

describe('sendTurn, a retry of a request that was already started', () => {
  beforeEach(async () => {
    resetStorySpies();
    storySpies.runTurn.mockImplementation(() => emptyTurnStream());
    const routingMod = await import('../features/providers/routing');
    vi.mocked(routingMod.resolveProviderForTurn).mockImplementation(async ({ turnOverride }) => ({
      selectedProvider: turnOverride?.providerId ?? 'anthropic',
      selectedModel: turnOverride?.model ?? 'claude-sonnet-5',
      reason: 'preferred',
      fallbackUsed: false,
    }));
    setup();
  });

  it('tells the next provider what the first one had already done', async () => {
    connectCodex();
    failAfter({
      message: USAGE_LIMIT,
      eventsOf: (spawned) => [...commented(spawned), ...editing(spawned)],
    });

    await send();

    expect(spawns().map((spawn) => spawn?.provider)).toEqual(['anthropic', 'codex']);
    expect(promptOf({ attempt: 0 })).not.toContain(NOTICE);
    const retried = promptOf({ attempt: 1 });
    expect(retried).toContain(REQUEST);
    expect(retried).toContain(NOTICE);
    expect(retried).toContain(`Bash: ${COMMENT} (finished)`);
    expect(retried).toContain('Edit: src/retry.ts (no result recorded)');
    expect(retried).toContain('- src/retry.ts');
  });

  it('says nothing when the first provider failed before it did anything', async () => {
    connectCodex();
    failAfter({
      message: USAGE_LIMIT,
      eventsOf: ({ runId }) => [
        { kind: 'provider_session_init', runId, providerSessionId: 'claude-session', at: NOW },
        { kind: 'assistant_text', runId, delta: '\n', at: NOW },
      ],
    });

    await send();

    expect(spawns()).toHaveLength(2);
    expect(promptOf({ attempt: 1 })).not.toContain(NOTICE);
  });

  it('never reports the work of an earlier message', async () => {
    connectCodex();
    useAppStore.setState({
      transcripts: {
        [AGENT_ID]: [
          { kind: 'user_text', runId: EARLIER_RUN, text: 'an older request', at: NOW },
          ...commented({ runId: EARLIER_RUN }),
        ],
      },
    });
    failAfter({ message: USAGE_LIMIT, eventsOf: () => [] });

    await send();

    expect(spawns()).toHaveLength(2);
    expect(promptOf({ attempt: 1 })).not.toContain(NOTICE);
  });

  it('tells the same provider too when an unreachable turn is sent again', async () => {
    failAfter({ message: UNREACHABLE, eventsOf: commented });

    await send();

    expect(spawns().map((spawn) => spawn?.model)).toEqual(['claude-sonnet-5', 'claude-sonnet-5']);
    expect(promptOf({ attempt: 1 })).toContain(`Bash: ${COMMENT} (finished)`);
  });

  it('keeps the work of every attempt along a chain of fallbacks', async () => {
    connectCodex();
    failAfter({ message: UNREACHABLE, eventsOf: commented });
    failAfter({ message: UNREACHABLE, eventsOf: editing });

    await send();

    expect(spawns().map((spawn) => spawn?.provider)).toEqual(['anthropic', 'anthropic', 'codex']);
    const last = promptOf({ attempt: 2 });
    expect(last).toContain('2 earlier attempts');
    expect(last).toContain(`Bash: ${COMMENT} (finished)`);
    expect(last).toContain('Edit: src/retry.ts (no result recorded)');
    expect(last.split(NOTICE)).toHaveLength(2);
  });

  it('tells the provider when it continues after its usage limit', async () => {
    failAfter({ message: USAGE_LIMIT, eventsOf: commented });
    await expect(send()).rejects.toThrow('usage limit');
    const [stop] = Object.values(useAppStore.getState().limitStops);
    if (stop === undefined) {
      throw new Error('the usage limit left no stop to continue');
    }

    await useAppStore.getState().sendTurn(stop.input);

    expect(spawns()).toHaveLength(2);
    expect(promptOf({ attempt: 1 })).toContain(`Bash: ${COMMENT} (finished)`);
  });

  it('leaves out the text a provider already gets with the prior turns', async () => {
    connectCodex();
    failAfter({ message: USAGE_LIMIT, eventsOf: editing });

    await send();

    const retried = promptOf({ attempt: 1 });
    expect(retried).toContain('Edit: src/retry.ts (no result recorded)');
    expect(retried).not.toContain('The end of what it wrote');
    expect(retried.split('I commented, now the retry.')).toHaveLength(2);
  });

  it('still sends the request when the stored transcript cannot be read', async () => {
    connectCodex();
    const warn = vi.spyOn(console, 'warn').mockImplementationOnce(() => undefined);
    const dbMod = await import('@goodboy/db');
    vi.mocked(dbMod.listTurnEventEntriesForAgent).mockRejectedValueOnce(new Error('locked'));
    failAfter({ message: USAGE_LIMIT, eventsOf: commented });

    await send();

    expect(promptOf({ attempt: 1 })).toContain(`Bash: ${COMMENT} (finished)`);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it.each([
    { held: 'nothing', count: 0 },
    { held: 'only its last row', count: 1 },
  ])('reads the stored transcript when the window holds $held of it', async ({ count }) => {
    failAfter({ message: USAGE_LIMIT, eventsOf: commented });
    await expect(send()).rejects.toThrow('usage limit');
    const [stop] = Object.values(useAppStore.getState().limitStops);
    if (stop === undefined) {
      throw new Error('the usage limit left no stop to continue');
    }
    const stored = useAppStore.getState().transcripts[AGENT_ID] ?? [];
    const dbMod = await import('@goodboy/db');
    vi.mocked(dbMod.listTurnEventEntriesForAgent).mockResolvedValueOnce(
      stored.map((event, index) => ({ id: turnEventIds.get(event) ?? `row-${index}`, event })),
    );
    useAppStore.setState({
      transcripts: count === 0 ? {} : { [AGENT_ID]: stored.slice(-count) },
    });

    await useAppStore.getState().sendTurn(stop.input);

    expect(promptOf({ attempt: 1 })).toContain(`Bash: ${COMMENT} (finished)`);
  });

  it('leaves the next message of the person alone', async () => {
    connectCodex();
    failAfter({ message: USAGE_LIMIT, eventsOf: commented });
    storySpies.runTurn.mockImplementationOnce(assistantTurnStream('done'));

    await send();
    await send();

    expect(spawns()).toHaveLength(3);
    expect(promptOf({ attempt: 1 })).toContain(NOTICE);
    expect(promptOf({ attempt: 2 })).not.toContain(NOTICE);
  });
});
