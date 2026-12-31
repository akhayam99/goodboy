import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertWorkspace } from '@goodboy/db';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  brandId,
  type AgentId,
  type MountId,
  type ProviderRunId,
  type SessionId,
} from '@goodboy/types';
import { CommandError } from '../../../shared/lib/invokeCommand';
import {
  buildStoryWorkspace,
  connectedAnthropicState,
  emptyTurnStream,
  importStore,
  injectDbFault,
  injectDbHook,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';
import { summarizerQueues } from '../turn/turnHelpers';
import type { SendTurnInput } from '../turn/types';
import { writerWaiters } from '../turn/writerWaiters';
import type { LimitStop } from './state';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
const openWindows = vi.hoisted((): string[] => []);
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  getAllWebviewWindows: async () => openWindows.map((label) => ({ label })),
}));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => ({ label: 'main' }) }));
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../features/chat/turn', async () =>
  (await import('../../storyHarness')).turnModuleMock(),
);
vi.mock('../../../features/permissions/permissions', async () =>
  (await import('../../storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../features/providers/providers', async () =>
  (await import('../../storyHarness')).providersModuleMock(),
);
vi.mock('../../../features/providers/routing', async () =>
  (await import('../../storyHarness')).routingModuleMock(),
);
vi.mock('../../../features/budget/budget', async () =>
  (await import('../../storyHarness')).budgetModuleMock(),
);
vi.mock('../../../features/worktree/worktree', async () =>
  (await import('../../storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../shared/lib/repo', async () =>
  (await import('../../storyHarness')).repoModuleMock(),
);
vi.mock('../../../features/plans/plans', async () =>
  (await import('../../storyHarness')).plansModuleMock(),
);
vi.mock('../../../shared/lib/readLaunchId', () => ({ readLaunchId: async () => 'launch-now' }));

const NOW_MS = Date.UTC(2026, 9, 23, 12, 0, 0);
const HOUR_MS = 60 * 60_000;
const RESET_MS = NOW_MS + HOUR_MS;
const DUE_MS = RESET_MS + 60_000;
const STOPPED_RUN = brandId<ProviderRunId>({ value: 'run-stopped' });
const SCRATCH = '/tmp/goodboy-root/scratch/harborline';
const ELSEWHERE = 'launch-now/win-second';
const workspace = buildStoryWorkspace({
  id: nextWorkspaceId(),
  name: 'Harborline',
  slug: 'harborline',
});

let useAppStore: StoryStore;
let sessionId: SessionId;
let agentId: AgentId;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type RouteParams = {
  readonly reason: 'preferred' | 'all-exceeded';
};

const routeTo = async ({ reason }: RouteParams) => {
  const routingMod = await import('../../../features/providers/routing');
  vi.mocked(routingMod.resolveProviderForTurn).mockResolvedValue({
    selectedProvider: 'anthropic',
    selectedModel: 'claude-sonnet-4-5',
    reason,
    fallbackUsed: false,
  });
};

const slice = () => useAppStore.getState();

const request = (): SendTurnInput => ({
  sessionId,
  agentId,
  content: 'Finish the export',
  confinedRole: 'implementer',
});

const stop = (): LimitStop => ({
  runId: STOPPED_RUN,
  agentId,
  sessionId,
  provider: 'anthropic',
  resetAtMs: RESET_MS,
  isScheduled: false,
  input: {
    ...request(),
    retry: { attempt: 0, provider: 'anthropic', model: 'sonnet-5.5', attachmentRefs: [] },
  },
});

const retry = () => slice().sendTurn({ ...request(), retryOf: STOPPED_RUN });

const rows = () =>
  rowsOf<{ id: string; state: string }>({ sql: 'SELECT id, state FROM limit_continuations' });

const offer = () => slice().recordLimitStop({ stop: stop() });

const schedule = async () => {
  await offer();
  await slice().continueAfterLimit({ runId: STOPPED_RUN });
  await slice().startDueLimitStops();
};

const claimElsewhere = () =>
  storySqlite().execute(
    "UPDATE limit_continuations SET state = 'starting', claimed_by = ? WHERE id = ?",
    [ELSEWHERE, STOPPED_RUN],
  );

const refuseFolder = () =>
  storySpies.acquireWriteSet.mockResolvedValue({
    isGranted: false,
    entries: [],
    blockedPath: SCRATCH,
    blockedBy: 'agent-elsewhere',
  });

const isWaiting = () => slice().agentWriterWait[agentId] !== undefined;

beforeEach(async () => {
  await resetStoryStore();
  openWindows.length = 0;
  await insertWorkspace({ db: await openStorySqlite(), workspace });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    projects: [],
    sessions: [],
    archivedSessions: {},
    ...connectedAnthropicState(),
  });
  await routeTo({ reason: 'preferred' });
  storySpies.scratchDirPrepare.mockResolvedValue(SCRATCH);
  stubStoryInvoke({ workspaces_with_unread: [] });
  storySpies.listLiveRunIds.mockResolvedValue(new Set<string>());
  storySpies.runTurn.mockImplementation(() => emptyTurnStream());
  const { session } = await slice().createSession({
    workspaceId: workspace.id,
    goal: 'Export the ledger',
    firstAgentKind: 'generic',
  });
  sessionId = session.id;
  const [agent] = slice().sessionPhaseRuns[sessionId] ?? [];
  if (agent === undefined) {
    throw new Error('createSession left no agent');
  }
  agentId = agent.id;
  await vi.waitFor(() =>
    expect(['running', 'starting']).not.toContain(slice().agentTurnState[agentId]?.kind),
  );
  await storySqlite().execute('UPDATE agents SET provider_run_id = ? WHERE id = ?', [
    STOPPED_RUN,
    agentId,
  ]);
  storySpies.runTurn.mockClear();
  vi.useFakeTimers({ now: NOW_MS, toFake: ['Date'] });
  useAppStore.setState({ providerProbeSeq: 1, limitStopsWorkspaceId: workspace.id });
});

afterEach(async () => {
  vi.useRealTimers();
  Reflect.deleteProperty(globalThis, 'window');
  await vi.waitFor(() => expect(summarizerQueues.size).toBe(0));
});

describe('a Retry that is refused keeps the offer', () => {
  it('shows the button again when every provider is over its limit', async () => {
    await offer();
    await routeTo({ reason: 'all-exceeded' });

    const result = await retry();

    expect(result.blockedOverBudget).toBe(true);
    expect(storySpies.runTurn).not.toHaveBeenCalled();
    expect(slice().limitStops[STOPPED_RUN]?.isScheduled).toBe(false);
    expect(await rows()).toEqual([{ id: STOPPED_RUN, state: 'offered' }]);
  });

  it('stays scheduled when the person cancels the wait for a busy folder', async () => {
    await schedule();
    refuseFolder();
    const turn = retry();
    await vi.waitFor(() => expect(isWaiting()).toBe(true));
    expect(slice().limitStops).toEqual({});

    slice().cancelWriterWait({ agentId });
    const result = await turn;

    expect(result).toEqual({ blockedOverBudget: false });
    expect(storySpies.runTurn).not.toHaveBeenCalled();
    expect(slice().limitStops[STOPPED_RUN]?.isScheduled).toBe(true);
    expect(await rows()).toEqual([{ id: STOPPED_RUN, state: 'scheduled' }]);
  });

  it('forgets the offer once the turn really started', async () => {
    await offer();

    await retry();

    expect(storySpies.runTurn).toHaveBeenCalledOnce();
    expect(slice().limitStops).toEqual({});
    await vi.waitFor(async () => expect(await rows()).toEqual([]));
  });

  it('still sends when the offer cannot be read', async () => {
    await offer();
    injectDbFault({ match: /SELECT state FROM limit_continuations/ });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await retry();

    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
    expect(storySpies.runTurn).toHaveBeenCalledOnce();
    expect(slice().limitStops).toEqual({});
  });
});

describe('two starts of the same stop send once', () => {
  it('sends the Retry and leaves the clock with nothing', async () => {
    await schedule();
    vi.setSystemTime(DUE_MS);

    await Promise.all([retry(), slice().startDueLimitStops()]);
    await slice().startDueLimitStops();

    expect(storySpies.runTurn).toHaveBeenCalledOnce();
  });

  it('answers a Retry while the start of the clock waits for the folder', async () => {
    await schedule();
    refuseFolder();
    vi.setSystemTime(DUE_MS);
    const clock = slice().startDueLimitStops();
    await vi.waitFor(() => expect(isWaiting()).toBe(true));

    expect(await retry()).toEqual({ blockedOverBudget: false, isAlreadySent: true });

    storySpies.acquireWriteSet.mockResolvedValue({
      isGranted: true,
      entries: [],
      blockedPath: null,
      blockedBy: null,
    });
    writerWaiters.wake();
    await clock;
    expect(storySpies.runTurn).toHaveBeenCalledOnce();
  });

  it('sends one of two clicks on Retry', async () => {
    await offer();

    await Promise.all([retry(), retry()]);

    expect(storySpies.runTurn).toHaveBeenCalledOnce();
  });

  it('loses to another window that takes the stop first', async () => {
    Reflect.set(globalThis, 'window', { __TAURI_INTERNALS__: {} });
    openWindows.push('main', 'win-second');
    await schedule();
    injectDbHook({
      match: /SET state = 'starting'/,
      before: async () => {
        await claimElsewhere();
      },
    });

    await expect(retry()).rejects.toThrow();

    expect(storySpies.runTurn).not.toHaveBeenCalled();
    expect(await rows()).toEqual([{ id: STOPPED_RUN, state: 'starting' }]);
  });
});

describe('a start that waits a long time', () => {
  it('is not offered again by its own window after an hour', async () => {
    await schedule();
    refuseFolder();
    vi.setSystemTime(DUE_MS);
    const turn = retry();
    await vi.waitFor(() => expect(isWaiting()).toBe(true));

    vi.setSystemTime(DUE_MS + 29 * 60_000);
    await slice().startDueLimitStops();

    expect(slice().limitStops).toEqual({});
    expect(await rows()).toEqual([{ id: STOPPED_RUN, state: 'starting' }]);
    vi.setSystemTime(DUE_MS + HOUR_MS);
    await slice().startDueLimitStops();
    expect(slice().limitStops).toEqual({});
    expect(isWaiting()).toBe(true);
    slice().cancelWriterWait({ agentId });
    await turn;
    expect(storySpies.runTurn).not.toHaveBeenCalled();
  });

  it('is left to the other window that holds it, and comes back when that one closed', async () => {
    Reflect.set(globalThis, 'window', { __TAURI_INTERNALS__: {} });
    openWindows.push('main', 'win-second');
    await schedule();
    await claimElsewhere();
    vi.setSystemTime(DUE_MS + 2 * HOUR_MS);

    await slice().startDueLimitStops();
    expect(slice().limitStops).toEqual({});
    expect(await rows()).toEqual([{ id: STOPPED_RUN, state: 'starting' }]);

    openWindows.length = 1;
    await slice().startDueLimitStops();
    expect(slice().limitStops[STOPPED_RUN]?.isScheduled).toBe(false);
    expect(storySpies.runTurn).not.toHaveBeenCalled();
  });
});

describe('a stop whose folder moved or is gone', () => {
  const GONE = {
    mountId: brandId<MountId>({ value: 'mount-ledger-core' }),
    mountRevision: 1,
    worktreePath: '/repo/ledger-core/.goodboy/worktrees/export',
  };
  const goneStop = (): LimitStop => ({
    ...stop(),
    input: { ...stop().input, mountTarget: GONE },
  });

  it('says so once, drops the button and leaves the turn to Retry', async () => {
    const reportError = vi.fn(async (_report: unknown) => undefined);
    useAppStore.setState({ reportError });
    await slice().recordLimitStop({ stop: goneStop() });
    vi.setSystemTime(DUE_MS);
    await slice().continueAfterLimit({ runId: STOPPED_RUN });
    await vi.waitFor(() => expect(reportError).toHaveBeenCalledOnce());
    await slice().startDueLimitStops();

    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({
        error: 'The folder this turn used moved or is gone. Retry sends it again.',
        sessionId,
      }),
    );
    expect(slice().limitStops).toEqual({});
    expect(await rows()).toEqual([]);
    expect(storySpies.runTurn).not.toHaveBeenCalled();

    await retry();
    expect(storySpies.runTurn).toHaveBeenCalledOnce();
  });

  it('drops the button when the folder is missing at the spawn', async () => {
    storySpies.turnSpawn.mockRejectedValueOnce(
      new CommandError({ kind: 'working_dir_missing', message: 'no such directory' }),
    );
    await offer();
    vi.setSystemTime(DUE_MS);
    await slice().continueAfterLimit({ runId: STOPPED_RUN });
    await vi.waitFor(async () => expect(await rows()).toEqual([]));
    await slice().startDueLimitStops();

    expect(slice().limitStops).toEqual({});
    expect(storySpies.runTurn).not.toHaveBeenCalled();
    expect(slice().transcripts[agentId]).toContainEqual(
      expect.objectContaining({ kind: 'error', message: expect.stringContaining('gone') }),
    );
  });
});
