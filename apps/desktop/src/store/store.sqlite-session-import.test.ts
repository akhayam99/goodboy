import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertWorkspace } from '@goodboy/db';
import type { ImportedConversation } from '@goodboy/core/session-import';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderId,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
  type WorkspaceId,
} from '@goodboy/types';
import { summarizerQueues } from './slices/turn/turnHelpers';
import {
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from './storyHarness';

vi.mock('@tauri-apps/api/core', async () => (await import('./storyHarness')).tauriCoreModuleMock());
vi.mock('@tauri-apps/api/event', async () =>
  (await import('./storyHarness')).tauriEventModuleMock(),
);
vi.mock('../shared/lib/db', async () => (await import('./storyHarness')).sqliteDbLibModuleMock());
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
vi.mock('../features/worktree/worktree', async () =>
  (await import('./storyHarness')).worktreeModuleMock(),
);
vi.mock('../shared/lib/repo', async () => (await import('./storyHarness')).repoModuleMock());
vi.mock('../features/plans/plans', async () => (await import('./storyHarness')).plansModuleMock());

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const ASKED_AT = brandId<IsoDateTime>({ value: '2026-01-05T09:00:00.000Z' });
const HISTORY = '## imported conversation (from Claude Code, most recent last)';

const CONVERSATION: ImportedConversation = {
  tool: 'claude-code',
  sourceSessionId: 'mock-1',
  title: 'Fix duplicate credit',
  cwd: '/work/ledger-core',
  gitBranch: 'main',
  startedAt: ASKED_AT,
  endedAt: ASKED_AT,
  messages: [
    { role: 'user', text: 'Why is the credit posted twice?', at: ASKED_AT },
    { role: 'assistant', text: 'The retry has no key.', at: ASKED_AT },
  ],
  olderLeftOut: 0,
  unreadableLines: 0,
  hiddenSecrets: 0,
};

const workspace = {
  ...buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' }),
  defaultPermissionMode: 'plan',
} as const;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type RouteParams = {
  readonly provider: ProviderId;
  readonly model: string;
};

const routeTo = async ({ provider, model }: RouteParams) => {
  const routing = await import('../features/providers/routing');
  vi.mocked(routing.resolveProviderForTurn).mockResolvedValue({
    selectedProvider: provider,
    selectedModel: model,
    reason: 'preferred',
    fallbackUsed: false,
  });
};

beforeEach(async () => {
  await resetStoryStore();
  await insertWorkspace({ db: await openStorySqlite(), workspace });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: WORKSPACE_ID,
    projects: [],
    sessions: [],
    archivedSessions: {},
    transcripts: {},
    ...connectedAnthropicState(),
  });
  await routeTo({ provider: 'anthropic', model: 'claude-sonnet-4-5' });
  storySpies.scratchDirPrepare.mockResolvedValue('/tmp/goodboy-root/scratch/harborline');
  stubStoryInvoke({ workspaces_with_unread: [] });
});

afterEach(async () => {
  await vi.waitFor(() => expect(summarizerQueues.size).toBe(0));
});

type ImportParams = {
  readonly conversation?: ImportedConversation;
  readonly returnToSessionId?: SessionId;
};

const importIt = ({ returnToSessionId, conversation }: ImportParams = {}) =>
  useAppStore.getState().importSession({
    workspaceId: WORKSPACE_ID,
    projectId: null,
    conversation: conversation ?? CONVERSATION,
    returnToSessionId: returnToSessionId ?? null,
  });

const agentOf = (sessionId: SessionId): AgentId => {
  const agent = useAppStore.getState().sessionPhaseRuns[sessionId]?.[0];
  if (agent === undefined) {
    throw new Error('the import left no agent');
  }
  return agent.id;
};

type RunArgs = {
  readonly runId: ProviderRunId;
  readonly providerSessionId?: string;
};

const answer = ({ providerSessionId }: { readonly providerSessionId: string | null }) => {
  storySpies.runTurn.mockImplementation(({ runId }: RunArgs) =>
    (async function* stream(): AsyncIterable<TurnEvent> {
      if (providerSessionId !== null) {
        yield { kind: 'provider_session_init', runId, providerSessionId, at: ASKED_AT };
      }
      yield { kind: 'assistant_text', runId, delta: 'On it.', at: ASKED_AT };
    })(),
  );
};

const promptsSent = (): ReadonlyArray<string> =>
  storySpies.runTurn.mock.calls.map(([args]) => JSON.stringify(args));

const countOf = async (table: string): Promise<number> =>
  (await rowsOf<{ n: number }>({ sql: `SELECT COUNT(*) AS n FROM ${table}` }))[0]?.n ?? -1;

const liveSessions = () =>
  rowsOf<{ goal: string }>({ sql: 'SELECT goal FROM sessions WHERE deleted_at IS NULL' });

describe('importSession on sqlite', () => {
  it('stores the conversation and starts no turn', async () => {
    const { session } = await importIt();
    const agentId = agentOf(session.id);
    const live = useAppStore.getState().transcripts[agentId] ?? [];

    expect(live.map((event) => event.kind)).toEqual([
      'decision_note',
      'user_text',
      'assistant_text',
      'done',
    ]);
    expect(storySpies.runTurn).not.toHaveBeenCalled();
    expect(await countOf('turn_events')).toBe(live.length);
    expect(await countOf('telemetry_records')).toBe(0);
    expect(await countOf('agent_turn_spans')).toBe(0);
    expect(await countOf('provider_runs')).toBe(0);
    expect(
      await rowsOf({ sql: 'SELECT goal, title_user_edited, permission_mode FROM sessions' }),
    ).toEqual([{ goal: 'Fix duplicate credit', title_user_edited: 1, permission_mode: 'plan' }]);
  });

  it('takes no permission from the words of an imported title', async () => {
    await importIt({ conversation: { ...CONVERSATION, title: 'Open a PR for the retry fix' } });

    expect(await liveSessions()).toEqual([{ goal: 'Imported from Claude Code' }]);
  });

  it.each([
    ['the conversation', /INSERT INTO turn_events/],
    ['the title', /UPDATE sessions SET goal/],
  ])('leaves no session behind when %s is not written, and a retry works', async (_name, match) => {
    injectDbFault({ match });

    await expect(importIt()).rejects.toThrow(/injected db fault|story_fault/);

    expect(await liveSessions()).toEqual([]);
    expect(await countOf('turn_events')).toBe(0);
    expect(useAppStore.getState().sessions).toEqual([]);
    expect(useAppStore.getState().currentSessionId).toBeNull();

    await importIt();
    expect(await liveSessions()).toEqual([{ goal: 'Fix duplicate credit' }]);
  });
});

describe('an import that fails while a session is open', () => {
  it('goes back to that session', async () => {
    const { session } = await useAppStore.getState().createSession({
      workspaceId: WORKSPACE_ID,
      goal: 'Reconcile the export',
      firstAgentKind: 'generic',
    });
    injectDbFault({ match: /INSERT INTO turn_events/ });

    await expect(importIt({ returnToSessionId: session.id })).rejects.toThrow('story_fault');

    expect(useAppStore.getState().currentSessionId).toBe(session.id);
    expect(await liveSessions()).toEqual([{ goal: 'Reconcile the export' }]);
  });
});

describe('the first message after an import', () => {
  it('carries the conversation once to a provider that keeps its own history', async () => {
    const { session } = await importIt();
    const agentId = agentOf(session.id);
    answer({ providerSessionId: 'provider-session-1' });

    await useAppStore.getState().sendTurn({ sessionId: session.id, agentId, content: 'Go on' });
    await useAppStore.getState().sendTurn({ sessionId: session.id, agentId, content: 'And then?' });

    const prompts = promptsSent();
    expect(prompts).toHaveLength(2);
    expect(prompts[0]).toContain(HISTORY);
    expect(prompts[0]?.split('Why is the credit posted twice?')).toHaveLength(2);
    expect(prompts[1]).not.toContain(HISTORY);
    expect(await rowsOf({ sql: 'SELECT goal FROM sessions' })).toEqual([
      { goal: 'Fix duplicate credit' },
    ]);
  });

  it('carries the conversation with every message to a provider that keeps none', async () => {
    const { session } = await importIt();
    const agentId = agentOf(session.id);
    useAppStore.setState({
      agentProviderOverride: { [agentId]: 'codex' },
      agentModelOverride: { [agentId]: 'gpt-5.5' },
    });
    await routeTo({ provider: 'codex', model: 'gpt-5.5' });
    answer({ providerSessionId: null });

    await useAppStore.getState().sendTurn({ sessionId: session.id, agentId, content: 'Go on' });
    await useAppStore.getState().sendTurn({ sessionId: session.id, agentId, content: 'And then?' });

    const prompts = promptsSent();
    expect(prompts).toHaveLength(2);
    expect(prompts.every((prompt) => prompt.includes(HISTORY))).toBe(true);
    expect(prompts[1]).toContain('assistant: On it.');
  });

  it('carries the conversation again when the provider lost the chat', async () => {
    const { session } = await importIt();
    const agentId = agentOf(session.id);
    answer({ providerSessionId: 'provider-session-1' });
    await useAppStore.getState().sendTurn({ sessionId: session.id, agentId, content: 'Go on' });
    storySpies.runTurn.mockImplementationOnce(() => {
      throw new Error('No conversation found with session ID: provider-session-1');
    });

    await useAppStore.getState().sendTurn({ sessionId: session.id, agentId, content: 'And then?' });

    const prompts = promptsSent();
    expect(prompts).toHaveLength(3);
    expect(prompts[1]).not.toContain(HISTORY);
    expect(prompts[2]).toContain(HISTORY);
    expect(prompts[2]).toContain('assistant: On it.');
  });

  it('carries the conversation when only the newest events are in memory', async () => {
    const { session } = await importIt();
    const agentId = agentOf(session.id);
    useAppStore.setState({
      transcripts: { [agentId]: [] },
      transcriptGaps: { [agentId]: 'failed' },
    });
    answer({ providerSessionId: 'provider-session-1' });

    await useAppStore.getState().sendTurn({ sessionId: session.id, agentId, content: 'Go on' });

    expect(promptsSent()[0]).toContain(HISTORY);
  });

  it('never adds a block to a session that was not imported', async () => {
    const { session } = await useAppStore.getState().createSession({
      workspaceId: WORKSPACE_ID,
      goal: 'Reconcile the export',
      firstAgentKind: 'generic',
    });
    answer({ providerSessionId: null });

    await useAppStore
      .getState()
      .sendTurn({ sessionId: session.id, agentId: agentOf(session.id), content: 'Go on' });

    expect(promptsSent()[0]).not.toContain('imported conversation');
  });
});
