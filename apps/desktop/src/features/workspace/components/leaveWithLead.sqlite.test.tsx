// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AUTO_OWNER_LEASE_MS } from '@goodboy/core/auto';
import {
  getAutoTree,
  getAutoTreeByRootAgent,
  insertWorkspace,
  listAutoDelegations,
} from '@goodboy/db';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { brandId, type AgentId, type AutoTreeId, type SessionId } from '@goodboy/types';
import {
  attachLedgerCore,
  createLeadRuns,
  DELEGATE_TO_TWO,
  importWindowModules,
} from '../../../test/leadRuns';
import { AppQuitSheet } from '../../../features/workspace/components/AppQuitSheet';
import { WindowCloseSheet } from '../../../features/workspace/components/WindowCloseSheet';
import { stopWork } from '../../../store/runtime/live-work/stopWork';
import { clearedWorkspaceState } from '../../../store/slices/workspaces/clearedWorkspaceState';
import { summarizerQueues } from '../../../store/slices/turn/turnHelpers';
import {
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
const page = vi.hoisted(() => ({
  handlers: new Map<string, () => void>(),
  destroy: vi.fn(async () => undefined),
}));

vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({ destroy: page.destroy }),
}));
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  getCurrentWebviewWindow: () => ({
    listen: async (event: string, handler: () => void) => {
      page.handlers.set(event, handler);
      return () => page.handlers.delete(event);
    },
  }),
}));
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../features/chat/turn', async () =>
  (await import('../../../store/storyHarness')).turnModuleMock(),
);
vi.mock('../../../features/permissions/permissions', async () =>
  (await import('../../../store/storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../features/providers/providers', async () =>
  (await import('../../../store/storyHarness')).providersModuleMock(),
);
vi.mock('../../../features/providers/routing', async () =>
  (await import('../../../store/storyHarness')).routingModuleMock(),
);
vi.mock('../../../features/budget/budget', async () =>
  (await import('../../../store/storyHarness')).budgetModuleMock(),
);
vi.mock('../../../features/worktree/worktree', async () =>
  (await import('../../../store/storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../shared/lib/repo', async () =>
  (await import('../../../store/storyHarness')).repoModuleMock(),
);
vi.mock('../../../features/plans/plans', async () =>
  (await import('../../../store/storyHarness')).plansModuleMock(),
);

const harborline = buildStoryWorkspace({
  id: nextWorkspaceId(),
  name: 'Harborline',
  slug: 'harborline',
});
const northwind = buildStoryWorkspace({
  id: nextWorkspaceId(),
  name: 'Northwind',
  slug: 'northwind',
});
const WAIT = { timeout: 8_000 };
const TICK_MS = 10;
const TICKS_TO_WAKE = 30;

let runs = createLeadRuns();

let useAppStore: StoryStore;
let startAutoRuntime: typeof import('../../../store/runtime/auto/startAutoRuntime').startAutoRuntime;
let stopRuntime: () => void = () => undefined;
let sessionId: SessionId;
let leadId: AgentId;
let treeId: AutoTreeId;

const ticksPass = async (): Promise<void> => {
  const { tauriDatabase } = await import('../../../shared/lib/db');
  const reads = vi.spyOn(tauriDatabase, 'select');
  await vi.waitFor(
    () =>
      expect(
        reads.mock.calls.filter(([sql]) => sql.includes('phase NOT IN')).length,
      ).toBeGreaterThan(TICKS_TO_WAKE),
    WAIT,
  );
  reads.mockRestore();
};

const treeNow = async () => {
  const tree = await getAutoTree({ db: storySqlite(), treeId });
  return { phase: tree?.phase, blockedReason: tree?.blockedReason };
};

const startLeadWithTwoAgents = async (): Promise<void> => {
  const { session } = await useAppStore.getState().createSession({
    workspaceId: harborline.id,
    goal: 'Reconcile the ledger export',
  });
  sessionId = session.id;
  const project = await attachLedgerCore({
    harness: await import('../../../store/storyHarness'),
    workspaceId: harborline.id,
    sessionId,
  });
  useAppStore.setState({ projects: [project] });
  leadId = await useAppStore
    .getState()
    .spawnAgent(sessionId, { kindOverride: 'auto', name: 'Lead' });
  stopRuntime = await startAutoRuntime({ isEnabled: true, tickMs: TICK_MS });
  await useAppStore.getState().sendTurn({
    sessionId,
    agentId: leadId,
    content: 'Reconcile the ledger export',
    origin: 'operator',
  });
  await vi.waitFor(() => expect(runs.leadTurns()).toHaveLength(1), WAIT);
  const tree = await getAutoTreeByRootAgent({ db: storySqlite(), rootAgentId: leadId });
  treeId = brandId<AutoTreeId>({ value: tree?.id ?? '' });
  runs.endRun({ runId: runs.leadTurns()[0]?.runId ?? '', text: DELEGATE_TO_TWO });
  await vi.waitFor(() => expect(runs.started).toHaveLength(3), WAIT);
  await vi.waitFor(async () => expect((await treeNow()).phase).toBe('waiting'), WAIT);
};

const holdLeaseElsewhere = () =>
  storySqlite().execute(
    "UPDATE auto_trees SET scheduler_owner = 'launch-before', owner_lease_expires_at = ?",
    [Date.now() + AUTO_OWNER_LEASE_MS],
  );

const appCommands = (): ReadonlyArray<string> =>
  storySpies.tauriInvoke.mock.calls.map(([command]) => String(command));

const startAppAgain = async (): Promise<void> => {
  stopRuntime();
  useAppStore.setState({
    ...clearedWorkspaceState(),
    autoTreeViews: {},
    currentWorkspaceId: null,
  });
  await useAppStore.getState().setCurrentWorkspace({ id: harborline.id });
  await vi.waitFor(
    () => expect(useAppStore.getState().sessions.some(({ id }) => id === sessionId)).toBe(true),
    WAIT,
  );
  stopRuntime = await startAutoRuntime({ isEnabled: true, tickMs: TICK_MS });
  await ticksPass();
};

beforeAll(async () => {
  useAppStore = await importStore();
  ({ startAutoRuntime } = await import('../../../store/runtime/auto/startAutoRuntime'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  runs = createLeadRuns();
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace: harborline });
  await insertWorkspace({ db, workspace: northwind });
  useAppStore.setState({
    workspaces: [harborline, northwind],
    currentWorkspaceId: harborline.id,
    projects: [],
    sessions: [],
    archivedSessions: {},
    ...connectedAnthropicState(),
  });
  runs.install({ modules: await importWindowModules() });
  await startLeadWithTwoAgents();
});

afterEach(async () => {
  stopRuntime();
  runs.endAll();
  await vi.waitFor(() => {
    const live = Object.values(useAppStore.getState().agentTurnState).filter(
      (turn) => turn?.kind === 'running' || turn?.kind === 'starting',
    );
    expect(live).toEqual([]);
    expect(summarizerQueues.size).toBe(0);
  }, WAIT);
});

const leaveEverything = async (): Promise<void> => {
  const { stillRunning } = await stopWork({
    getState: useAppStore.getState,
    scope: { kind: 'all' },
    reason: 'leave',
  });
  expect(stillRunning).toBe(0);
};

const expectNoTurnByItself = async (): Promise<void> => {
  await ticksPass();
  expect({ turns: runs.leadTurns().length, tree: await treeNow() }).toEqual({
    turns: 1,
    tree: { phase: 'stopped', blockedReason: null },
  });
};

describe('leaving while a Lead has two agents at work', () => {
  it('switching the workspace starts no Lead turn, not on the way back either', async () => {
    await useAppStore.getState().setCurrentWorkspace({ id: northwind.id });
    await expectNoTurnByItself();

    await useAppStore.getState().setCurrentWorkspace({ id: harborline.id });
    await expectNoTurnByItself();

    await startAppAgain();
    await expectNoTurnByItself();
  });

  it('disconnecting the workspace starts no Lead turn, not after connecting it again', async () => {
    await useAppStore.getState().disconnectWorkspace(harborline.id);
    await expectNoTurnByItself();

    useAppStore.setState({ workspaces: [harborline, northwind] });
    await startAppAgain();
    await expectNoTurnByItself();
  });

  it('closing a window starts no Lead turn, now or at the next start', async () => {
    await leaveEverything();
    await expectNoTurnByItself();

    await startAppAgain();
    await expectNoTurnByItself();
  });

  it('quitting starts no Lead turn at the next start', async () => {
    await leaveEverything();
    await startAppAgain();

    await expectNoTurnByItself();
  });

  it('leaves the Lead of a workspace that another window shows alone', async () => {
    useAppStore.setState({ ...clearedWorkspaceState(), currentWorkspaceId: northwind.id });

    await leaveEverything();
    await ticksPass();

    expect(await treeNow()).toEqual({ phase: 'waiting', blockedReason: null });
    expect(runs.live.size).toBe(2);
  });

  it('brings the stopped work back when the person presses Continue', async () => {
    await leaveEverything();
    await startAppAgain();
    const before = runs.leadTurns().length;

    await useAppStore.getState().continueStoppedAgent({ sessionId, agentId: leadId });

    await vi.waitFor(() => expect(runs.leadTurns()).toHaveLength(before + 1), WAIT);
    const prompt = runs.leadTurns().at(-1)?.prompt ?? '';
    expect(prompt).toContain('map the ledger export');
    expect(prompt).toContain('find why the export drifts');
  });
});

describe('leaving while a Lead still belongs to a launch that is gone', () => {
  const openAfterCrash = async (): Promise<void> => {
    stopRuntime();
    await holdLeaseElsewhere();
    runs.endAll();
    await vi.waitFor(
      () => expect(storySpies.worktreeChangedFiles).toHaveBeenCalledTimes(runs.started.length),
      WAIT,
    );
    await startAppAgain();
  };

  const expectLeadUntouched = async (): Promise<void> => {
    expect(await treeNow()).toEqual({ phase: 'waiting', blockedReason: null });
    expect(runs.leadTurns()).toHaveLength(1);
  };

  beforeEach(openAfterCrash);

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    page.handlers.clear();
    page.destroy.mockClear();
  });

  it('switches the workspace', async () => {
    await useAppStore.getState().setCurrentWorkspace({ id: northwind.id });

    expect(useAppStore.getState().workspaceSwitchError).toBeNull();
    expect(useAppStore.getState().currentWorkspaceId).toBe(northwind.id);
    await expectLeadUntouched();
  });

  it('disconnects the workspace', async () => {
    await useAppStore.getState().disconnectWorkspace(harborline.id);

    expect(useAppStore.getState().workspaces.map(({ id }) => id)).toEqual([northwind.id]);
    await expectLeadUntouched();
  });

  it('closes the window', async () => {
    vi.stubGlobal('__TAURI_INTERNALS__', {});
    render(<WindowCloseSheet initialAsk={{ count: 1, isStuck: false }} />);

    fireEvent.click(screen.getByRole('button', { name: 'Stop 1 agent' }));

    await vi.waitFor(() => expect(page.destroy).toHaveBeenCalledTimes(1), WAIT);
    await expectLeadUntouched();
  });

  it('quits', async () => {
    vi.stubGlobal('__TAURI_INTERNALS__', {});
    stubStoryInvoke({ app_quit_stopped: null });
    render(<AppQuitSheet />);
    await vi.waitFor(() => expect(page.handlers.has('goodboy://quit-stop')).toBe(true), WAIT);

    page.handlers.get('goodboy://quit-stop')?.();

    await vi.waitFor(() => expect(appCommands()).toContain('app_quit_stopped'), WAIT);
    await expectLeadUntouched();
  });

  it('archives its session', async () => {
    await useAppStore.getState().archiveTask(sessionId);

    expect(useAppStore.getState().sessions.map(({ id }) => id)).not.toContain(sessionId);
  });

  it('keeps the session when an agent of the Lead is alive in another window', async () => {
    const [agent] = runs.started.filter(({ role }) => role !== 'auto');
    runs.live.add(agent?.runId ?? '');

    await expect(useAppStore.getState().archiveTask(sessionId)).rejects.toThrow(
      /the session stays where it was/,
    );

    expect(useAppStore.getState().sessions.map(({ id }) => id)).toContain(sessionId);
    runs.live.clear();
  });
});

describe('a Lead cut by an update or a crash', () => {
  it('recovers its own work at the next start, as the docs say', async () => {
    stopRuntime();
    runs.live.clear();
    await storySqlite().execute('UPDATE auto_trees SET owner_lease_expires_at = 0');

    await startAppAgain();

    await vi.waitFor(() => expect(runs.leadTurns()).toHaveLength(2), WAIT);
    const stopped = await rowsOf<{ stopped_by: string | null }>({
      sql: 'SELECT stopped_by FROM agents WHERE parent_agent_id = ?',
      params: [leadId],
    });
    expect(stopped.map((row) => row.stopped_by)).toEqual(['app', 'app']);
    expect(
      (await listAutoDelegations({ db: storySqlite(), treeId })).every(
        ({ outcome }) => outcome !== 'stopped',
      ),
    ).toBe(true);
  });
});
