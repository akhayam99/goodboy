import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject, insertSessionMount, insertWorkspace } from '@goodboy/db';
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
import { CommandError } from '../shared/lib/invokeCommand';
import { summarizerQueues } from './slices/turn/turnHelpers';
import { openTurnStartWindow } from './slices/turn/turnStartWindow';
import {
  buildStoryProject,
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
  storySqlite,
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
const SENTENCE = 'The app hit an internal error and stopped this run';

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

const PROJECT_ID = brandId<ProjectId>({ value: 'project-ledger-core' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-ledger-core' });
const WORKTREE_PATH = '/tmp/goodboy-root/worktrees/ledger-core';

const folderGone = () =>
  async function* stream(): AsyncIterable<TurnEvent> {
    yield* [];
    throw new CommandError({
      kind: 'working_dir_missing',
      message: `the working folder is missing: ${WORKTREE_PATH}`,
    });
  };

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
    stubStoryInvoke({ workspaces_with_unread: [], log_render_crash: null });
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
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith(
      'log_render_crash',
      expect.objectContaining({
        message: 'Minified React error #185',
        componentStack: 'caught by the turn pipeline while applying a stream event',
      }),
    );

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

  it('still knows what the run wrote and that the provider failed when showing an event throws', async () => {
    storySpies.runTurn.mockImplementation(({ runId }: RunArgs) =>
      streamOf({
        events: [
          text({ runId, delta: 'Reading the export. ' }),
          { kind: 'file_edit', runId, path: 'src/export.ts', editType: 'modify', at: AT },
          { kind: 'error', runId, message: 'the export could not be read', at: AT },
        ],
      })(),
    );
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    stubStoryInvoke({ workspaces_with_unread: [], log_render_crash: null });
    const clearModelUnavailable = vi.fn(async () => undefined);
    useAppStore.setState({ clearModelUnavailable });
    const unsubscribe = useAppStore.subscribe((state, previous) => {
      const shown = state.transcripts[agentId] ?? [];
      const known = previous.transcripts[agentId] ?? [];
      const last = shown.at(-1)?.kind;
      if (shown.length > known.length && (last === 'file_edit' || last === 'error')) {
        throw new Error('Minified React error #185');
      }
    });
    openTurnStartWindow({ agentId });
    const onSettled = vi.fn();

    await useAppStore
      .getState()
      .sendTurn({ sessionId, agentId, content: 'Reconcile the ledger export', onSettled });
    unsubscribe();
    const swallowed = warn.mock.calls.filter(([line]) =>
      String(line).startsWith('applying a stream event failed'),
    );
    warn.mockRestore();

    expect(swallowed).toHaveLength(2);
    expect(onSettled).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        assistantText: 'Reading the export. ',
        filesTouched: ['src/export.ts'],
      }),
    );
    expect(clearModelUnavailable).not.toHaveBeenCalled();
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
      'An internal error stopped a turn',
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

describe('sendTurn on sqlite: a missing working folder', () => {
  const loadSessionMounts = vi.fn(async () => []);
  const recordResolvePhase = vi.fn(async () => undefined);

  beforeEach(async () => {
    loadSessionMounts.mockClear();
    recordResolvePhase.mockClear();
    const db = storySqlite();
    await insertProject({
      db,
      project: buildStoryProject({
        id: PROJECT_ID,
        workspaceId: WORKSPACE_ID,
        name: 'ledger-core',
        rootPath: '/tmp/goodboy-root/repos/ledger-core',
      }),
    });
    await insertSessionMount({
      db,
      mount: {
        id: MOUNT_ID,
        sessionId,
        projectId: PROJECT_ID,
        worktreePath: WORKTREE_PATH,
        lastWorktreePath: null,
        branch: 'goodboy/ledger-core',
        baseBranch: 'main',
        parallelIndex: 0,
        mountName: 'ledger-core',
        repoSlug: null,
        isAttached: true,
        diskState: 'present',
        revision: 0,
        createdAt: AT,
        updatedAt: AT,
      },
    });
    useAppStore.setState({
      loadSessionMounts,
      recordResolvePhase,
      sessionProjectMounts: {
        [sessionId]: [
          {
            projectId: PROJECT_ID,
            mountName: 'ledger-core',
            worktreePath: WORKTREE_PATH,
            repoRoot: '/tmp/goodboy-root/repos/ledger-core',
            branch: 'goodboy/ledger-core',
            mountId: MOUNT_ID,
            sessionId,
            lastWorktreePath: null,
            baseBranch: null,
            parallelIndex: 0,
            isAttached: true,
            diskState: 'present',
            revision: 0,
          },
        ],
      },
    });
  });

  it('marks the mount missing and names the folder, with no fallback to another provider', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    storySpies.runTurn.mockImplementation(folderGone());
    openTurnStartWindow({ agentId });

    await expect(send()).rejects.toThrow('the working folder is missing');
    warn.mockRestore();

    expect(storySpies.runTurn).toHaveBeenCalledOnce();
    const mounts = await rowsOf<{ disk_state: string; is_attached: number }>({
      sql: 'SELECT disk_state, is_attached FROM session_worktrees WHERE id = ?',
      params: [MOUNT_ID],
    });
    expect(mounts).toEqual([{ disk_state: 'missing', is_attached: 0 }]);
    expect(loadSessionMounts).toHaveBeenCalledExactlyOnceWith({ sessionId });
    const errors = transcript().filter((event) => event.kind === 'error');
    expect(errors).toEqual([
      expect.objectContaining({
        message: 'The folder of ledger-core is gone. Reopen it, then retry.',
        mountId: MOUNT_ID,
        retryable: true,
      }),
    ]);
  });

  it('fails a fix run with copy_missing and leaves the mount alone when its copy is gone', async () => {
    stubStoryInvoke({ workspaces_with_unread: [], history_copy_git_dirs: null });
    storySpies.runTurn.mockImplementation(folderGone());
    useAppStore.setState({
      agentKindOverride: { [agentId]: 'resolver' },
      recordResolveAttempt: vi.fn(async () => 'attempt-1'),
    });
    openTurnStartWindow({ agentId });

    await expect(
      useAppStore.getState().sendTurn({
        sessionId,
        agentId,
        content: 'Fix the Harborline comment',
        resolveCopyPath: '/tmp/goodboy-root/copies/ledger-core-fix',
      }),
    ).rejects.toThrow('the working folder is missing');

    expect(recordResolvePhase).toHaveBeenCalledWith(
      expect.objectContaining({ phase: 'failed', failureCause: 'copy_missing' }),
    );
    const mounts = await rowsOf<{ disk_state: string }>({
      sql: 'SELECT disk_state FROM session_worktrees WHERE id = ?',
      params: [MOUNT_ID],
    });
    expect(mounts).toEqual([{ disk_state: 'present' }]);
    const errors = transcript().filter((event) => event.kind === 'error');
    expect(errors).toEqual([
      expect.objectContaining({
        message: 'The working copy of this fix is gone. Retry makes a new one.',
      }),
    ]);
  });
});
