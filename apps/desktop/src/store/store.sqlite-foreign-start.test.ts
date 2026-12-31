import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  insertAgent,
  insertWorkspace,
  listAgentsForSessions,
  recordAgentStatus,
} from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
  type WorkspaceId,
} from '@goodboy/types';
import type { AgentInsertArgs } from '../features/workflows/workflows';
import { startPortsOf } from '../features/companion/actions/startPorts';
import { entriesOf } from '../features/commands/resolve/entriesOf';
import { nextNeedsYou } from '../features/workspace/nextNeedsYou';
import { sessionOrderFromStore } from './slices/session-view/sessionOrderFromStore';
import { loadSessionById } from './slices/sessions/loadSessionById';
import { onScreenSessionsOf } from '../shared/utils/onScreenSessionsOf';
import { summarizerQueues } from './slices/turn/turnHelpers';
import {
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from './storyHarness';

vi.mock('@tauri-apps/api/core', async () => (await import('./storyHarness')).tauriCoreModuleMock());
vi.mock('@tauri-apps/api/event', async () =>
  (await import('./storyHarness')).tauriEventModuleMock(),
);
vi.mock('../shared/lib/db', async () => (await import('./storyHarness')).sqliteDbLibModuleMock());
vi.mock('../features/chat/turn', async () => {
  const actual =
    await vi.importActual<typeof import('../features/chat/turn')>('../features/chat/turn');
  return {
    ...(await import('./storyHarness')).turnModuleMock(),
    encodeAuthRequiredMessage: actual.encodeAuthRequiredMessage,
    decodeAuthRequiredMessage: actual.decodeAuthRequiredMessage,
    decodeCliTooOldMessage: actual.decodeCliTooOldMessage,
  };
});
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

const isSessionId = (value: unknown): value is SessionId => typeof value === 'string';

const HARBORLINE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const CASCADIA_ID = brandId<WorkspaceId>({ value: 'workspace-cascadia' });
const AT = brandId<IsoDateTime>({ value: '2026-12-23T09:00:00.000Z' });
const REPLY = 'The ledger-core totals are settled.';
const ASK = 'Settle the totals in ledger-core';

const harborline = buildStoryWorkspace({
  id: HARBORLINE_ID,
  name: 'Harborline',
  slug: 'harborline',
});
const cascadia = buildStoryWorkspace({
  id: CASCADIA_ID,
  name: 'Cascadia',
  slug: 'cascadia',
});

let useAppStore: StoryStore;
let sessionId: SessionId;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type RunArgs = { readonly runId: ProviderRunId };

const replyWith = (text: string) => {
  storySpies.runTurn.mockImplementation(({ runId }: RunArgs) =>
    (async function* stream(): AsyncIterable<TurnEvent> {
      yield { kind: 'assistant_text', runId, delta: text, at: AT };
    })(),
  );
};

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace: harborline });
  await insertWorkspace({ db, workspace: cascadia });
  useAppStore.setState({
    workspaces: [harborline, cascadia],
    currentWorkspaceId: CASCADIA_ID,
    projects: [],
    sessions: [],
    archivedSessions: {},
    ...connectedAnthropicState(),
  });
  const routingMod = await import('../features/providers/routing');
  vi.mocked(routingMod.resolveProviderForTurn).mockResolvedValue({
    selectedProvider: 'anthropic',
    selectedModel: 'claude-sonnet-4-5',
    reason: 'preferred',
    fallbackUsed: false,
  });
  storySpies.scratchDirPrepare.mockResolvedValue('/tmp/goodboy-root/scratch/harborline');
  stubStoryInvoke({
    workspaces_with_unread: [],
    browser_cover_end: null,
    gh_run: { stdout: '', stderr: 'no git remotes found', exitCode: 1 },
  });
  storySpies.invokeAgentInsert.mockImplementation((run: AgentInsertArgs) =>
    insertAgent(storySqlite(), run),
  );
  storySpies.invokeAgentList.mockImplementation(async (id: unknown) => {
    if (!isSessionId(id)) {
      return [];
    }
    return [...((await listAgentsForSessions(storySqlite(), [id])).get(id) ?? [])];
  });
  storySpies.invokeAgentUpdateStatus.mockImplementation((id: AgentId, fields) =>
    recordAgentStatus(storySqlite(), id, fields),
  );
  replyWith(REPLY);
  const { session } = await useAppStore.getState().createSession({
    workspaceId: HARBORLINE_ID,
    goal: ASK,
  });
  sessionId = session.id;
});

afterEach(async () => {
  await vi.waitFor(() => expect(summarizerQueues.size).toBe(0));
});

const startIt = () =>
  startPortsOf({
    resolveTask: async () => {
      throw new Error('No task backs this start');
    },
  }).launch({
    sessionId,
    mode: 'default',
    startKind: 'lead',
    preset: null,
    ask: ASK,
    limit: null,
    level: null,
  });

const idsOf = (sessions: ReadonlyArray<{ readonly id: string }>): ReadonlyArray<string> =>
  sessions.map((session) => session.id);

const foreignAgentOf = async () => {
  const agents = (await listAgentsForSessions(storySqlite(), [sessionId])).get(sessionId) ?? [];
  return agents[0] ?? null;
};

describe('a start in a workspace that is not on screen', () => {
  it('runs the agent of that session to its end and saves the result', async () => {
    const loaded = await loadSessionById({
      set: useAppStore.setState,
      get: useAppStore.getState,
      sessionId,
    });
    expect(loaded?.workspaceId).toBe(HARBORLINE_ID);
    await useAppStore.getState().spawnAgent(sessionId, {
      kindOverride: 'implementer',
      initialPrompt: ASK,
    });

    await vi.waitFor(() => expect(storySpies.runTurn).toHaveBeenCalledTimes(1));
    await vi.waitFor(async () => {
      const agent = await foreignAgentOf();
      expect(agent).not.toBeNull();
      expect(['running', 'pending']).not.toContain(agent?.status);
    });
    const state = useAppStore.getState();
    const [agent] = state.sessionPhaseRuns[sessionId] ?? [];
    expect(agent).toBeDefined();
    const saved = state.transcripts[agent?.id ?? ''] ?? [];
    expect(JSON.stringify(saved)).toContain(REPLY);
  });

  it('keeps that session out of every list of the workspace on screen', async () => {
    await startIt();
    const state = useAppStore.getState();

    expect(idsOf(onScreenSessionsOf({ state }))).not.toContain(sessionId);
    expect(sessionOrderFromStore({ state, workspaceId: CASCADIA_ID })).not.toContain(sessionId);
    expect(nextNeedsYou({ state })?.sessionId).not.toBe(sessionId);
    const entries = entriesOf({
      kind: 'session',
      state,
      now: Date.now(),
      choices: [],
      agentId: null,
    });
    expect(entries.map((entry) => entry.value)).not.toContain(sessionId);
  });

  it('shows the session once when the screen moves to its workspace', async () => {
    await startIt();

    await useAppStore.getState().setCurrentWorkspace({ id: HARBORLINE_ID });

    const state = useAppStore.getState();
    expect(idsOf(state.sessions).filter((id) => id === sessionId)).toHaveLength(1);
    expect(idsOf(onScreenSessionsOf({ state }))).toContain(sessionId);
  });
});
