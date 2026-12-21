import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
  type WorkspaceId,
} from '@goodboy/types';
import { summarizerQueues } from './slices/turn/turnHelpers';
import { openTurnStartWindow } from './slices/turn/turnStartWindow';
import {
  buildStoryWorkspace,
  connectedAnthropicState,
  emptyTurnStream,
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
const AT = brandId<IsoDateTime>({ value: '2026-09-30T09:00:00.000Z' });
const SENTENCE = 'Goodboy hit an internal error and stopped this run';

const workspace = buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' });

let useAppStore: StoryStore;
let sessionId: SessionId;
let agentId: AgentId;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type RunArgs = { readonly runId: ProviderRunId };

const text = ({ runId, delta }: { readonly runId: ProviderRunId; readonly delta: string }) =>
  ({ kind: 'assistant_text', runId, delta, at: AT }) satisfies TurnEvent;

const streamOf = ({ events }: { readonly events: ReadonlyArray<TurnEvent> }) =>
  async function* stream(): AsyncIterable<TurnEvent> {
    for (const event of events) {
      yield event;
    }
  };

const send = () =>
  useAppStore
    .getState()
    .sendTurn({ sessionId, agentId, content: 'Reconcile the Harborline ledger export' });

const providerRuns = () =>
  rowsOf<{ id: string; status_kind: string; status_payload: string }>({
    sql: "SELECT id, status_kind, status_payload FROM provider_runs WHERE json_extract(status_payload, '$.routingDecision') IS NOT NULL ORDER BY created_at, rowid",
  });

const agentRows = () =>
  rowsOf<{ id: string; status: string }>({
    sql: 'SELECT id, status FROM agents WHERE session_id = ?',
    params: [sessionId],
  });

const transcript = () => useAppStore.getState().transcripts[agentId] ?? [];

beforeEach(async () => {
  await resetStoryStore();
  await insertWorkspace({ db: await openStorySqlite(), workspace });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: WORKSPACE_ID,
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
  stubStoryInvoke({ workspaces_with_unread: [] });
  storySpies.cancelTurn.mockResolvedValue(undefined);
  storySpies.runTurn.mockImplementation(() => emptyTurnStream());
  const { session } = await useAppStore.getState().createSession({
    workspaceId: WORKSPACE_ID,
    goal: 'Reconcile the Harborline ledger export',
    firstAgentKind: 'generic',
  });
  sessionId = brandId<SessionId>({ value: session.id });
  const [agent] = useAppStore.getState().sessionPhaseRuns[sessionId] ?? [];
  if (agent === undefined) {
    throw new Error('createSession left no agent');
  }
  agentId = agent.id;
});

afterEach(async () => {
  await vi.waitFor(() => expect(summarizerQueues.size).toBe(0));
});

describe('sendTurn on sqlite: an app exception is not a provider failure', () => {
  it('keeps reading when a store subscriber throws while applying an event', async () => {
    storySpies.runTurn.mockImplementation(({ runId }: RunArgs) =>
      streamOf({
        events: [
          text({ runId, delta: 'Reading the export. ' }),
          {
            kind: 'usage',
            runId,
            usage: { inputTokens: 10, outputTokens: 5, cachedInputTokens: 0, estimatedCostUsd: 0 },
            at: AT,
          },
          text({ runId, delta: 'Ledger reconciled.' }),
        ],
      })(),
    );
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let hasThrown = false;
    const unsubscribe = useAppStore.subscribe((state, previous) => {
      if (!hasThrown && state.sessionTelemetry !== previous.sessionTelemetry) {
        hasThrown = true;
        throw new Error('Minified React error #185');
      }
    });
    openTurnStartWindow({ agentId });

    await send();
    unsubscribe();

    expect(hasThrown).toBe(true);
    expect(warn).toHaveBeenCalledWith(
      'applying a stream event failed, the run keeps reading',
      expect.objectContaining({ message: 'Minified React error #185' }),
    );
    warn.mockRestore();

    const runs = await providerRuns();
    expect(runs.map((run) => run.status_kind)).toEqual(['succeeded']);
    expect(storySpies.cancelTurn).not.toHaveBeenCalled();
    expect((await agentRows()).map((row) => row.status)).toEqual(['completed']);
    expect(
      transcript().some(
        (event) => event.kind === 'assistant_text' && event.delta.includes('Ledger'),
      ),
    ).toBe(true);
    expect(transcript().some((event) => event.kind === 'error')).toBe(false);
  });

  it('stops the run by id first, then stores app_error and offers Retry when the settle throws', async () => {
    storySpies.runTurn.mockImplementation(({ runId }: RunArgs) =>
      streamOf({ events: [text({ runId, delta: 'Ledger reconciled.' })] })(),
    );
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    injectDbFault({ match: /UPDATE provider_runs SET status_kind/, message: 'disk full' });
    openTurnStartWindow({ agentId });

    await expect(send()).rejects.toThrow(SENTENCE);

    expect(warn).toHaveBeenCalledWith(
      'Goodboy hit an internal error during a turn',
      expect.objectContaining({ message: SENTENCE }),
    );
    warn.mockRestore();

    const runs = await providerRuns();
    expect(storySpies.cancelTurn).toHaveBeenCalledExactlyOnceWith(runs[0]?.id);
    expect(runs.map((run) => run.status_kind)).toEqual(['failed']);
    expect(runs[0]?.status_payload).toContain(SENTENCE);
    expect(runs[0]?.status_payload).not.toContain('disk full');
    const errors = transcript().filter((event) => event.kind === 'error');
    expect(errors).toEqual([expect.objectContaining({ message: SENTENCE, retryable: true })]);
    expect((await agentRows()).map((row) => row.status)).toEqual(['failed']);
  });
});
