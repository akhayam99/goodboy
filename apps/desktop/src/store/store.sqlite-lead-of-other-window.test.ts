import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAutoTreeByRootAgent, insertWorkspace } from '@goodboy/db';
import { nextWorkspaceId } from '@goodboy/types/testing';
import type { AgentId, SessionId, WorkspaceId } from '@goodboy/types';
import type { AutoBridgeBus } from '../features/auto/bridge/autoBridgeProtocol';
import {
  attachLedgerCore,
  createLeadRuns,
  DELEGATE_TO_TWO,
  importWindowModules,
  type WindowModules,
} from '../test/leadRuns';
import { clearedWorkspaceState } from './slices/workspaces/clearedWorkspaceState';
import {
  buildStoryProject,
  buildStoryWorkspace,
  connectedAnthropicState,
  openStorySqlite,
  resetStorySpies,
  STORE_IMPORT_TIMEOUT_MS,
  storySqlite,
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

type Handler = (payload: unknown) => void;

const memoryBus = (): AutoBridgeBus => {
  const handlers = new Map<string, Set<Handler>>();
  return {
    emit: async ({ event, payload }) => {
      const copy: unknown = JSON.parse(JSON.stringify(payload));
      for (const handler of handlers.get(event) ?? []) {
        handler(copy);
      }
    },
    listen: async ({ event, onPayload }) => {
      const listening = handlers.get(event) ?? new Set<Handler>();
      listening.add(onPayload);
      handlers.set(event, listening);
      return () => {
        listening.delete(onPayload);
      };
    },
  };
};

type AppWindow = Readonly<{
  store: StoryStore;
  start: () => Promise<void>;
  stop: () => void;
}>;

type ImportParams = {
  readonly name: 'main' | 'second';
};

let runs = createLeadRuns();
let bus = memoryBus();
let modules: WindowModules;
let main: AppWindow;
let second: AppWindow;
let sharedDb: typeof import('../shared/lib/db').tauriDatabase;
let sessionId: SessionId;
let leadId: AgentId;

const windowOf = async ({ name }: ImportParams): Promise<AppWindow> => {
  const { importStore } = await import('./storyHarness');
  const store = await importStore();
  const { startAutoRuntime } = await import('./runtime/auto/startAutoRuntime');
  let stop: () => void = () => undefined;
  return {
    store,
    start: async () => {
      stop = await startAutoRuntime({
        isEnabled: true,
        tickMs: TICK_MS,
        bus,
        isMain: name === 'main',
      });
    },
    stop: () => {
      stop();
      stop = () => undefined;
    },
  };
};

type OpenParams = {
  readonly window: AppWindow;
  readonly workspaceId: WorkspaceId;
};

const showWorkspace = async ({ window, workspaceId }: OpenParams): Promise<void> => {
  window.store.setState({
    ...clearedWorkspaceState(),
    autoTreeViews: {},
    currentWorkspaceId: null,
    workspaces: [harborline, northwind],
    ...connectedAnthropicState(),
  });
  await window.store.getState().setCurrentWorkspace({ id: workspaceId });
  await vi.waitFor(() => expect(window.store.getState().boardReady).toBe(true), WAIT);
};

const ticksPass = async (): Promise<void> => {
  const reads = vi.spyOn(sharedDb, 'select');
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
  const tree = await getAutoTreeByRootAgent({ db: storySqlite(), rootAgentId: leadId });
  return { phase: tree?.phase, blockedReason: tree?.blockedReason };
};

const makeLeadIn = async ({ window }: { readonly window: AppWindow }): Promise<void> => {
  const { session } = await window.store.getState().createSession({
    workspaceId: harborline.id,
    goal: 'Reconcile the ledger export',
  });
  sessionId = session.id;
  const project = await attachLedgerCore({
    harness: { storySqlite, buildStoryProject },
    workspaceId: harborline.id,
    sessionId,
  });
  window.store.setState({ projects: [project] });
  leadId = await window.store
    .getState()
    .spawnAgent(sessionId, { kindOverride: 'auto', name: 'Lead' });
};

const writeToLead = async ({ window }: { readonly window: AppWindow }): Promise<void> => {
  await window.store.getState().sendTurn({
    sessionId,
    agentId: leadId,
    content: 'Reconcile the ledger export',
    origin: 'operator',
  });
};

const askAndDelegate = async ({ window }: { readonly window: AppWindow }): Promise<void> => {
  await writeToLead({ window });
  await vi.waitFor(() => expect(runs.leadTurns()).toHaveLength(1), WAIT);
  runs.endRun({ runId: runs.leadTurns()[0]?.runId ?? '', text: DELEGATE_TO_TWO });
  await vi.waitFor(() => expect(runs.started).toHaveLength(3), WAIT);
  await vi.waitFor(async () => expect((await treeNow()).phase).toBe('waiting'), WAIT);
};

const crash = async (): Promise<void> => {
  main.stop();
  second.stop();
  runs.live.clear();
  bus = memoryBus();
  await storySqlite().execute('UPDATE auto_trees SET owner_lease_expires_at = 0');
};

beforeAll(async () => {
  modules = await importWindowModules();
  main = await windowOf({ name: 'main' });
  ({ tauriDatabase: sharedDb } = await import('../shared/lib/db'));
  vi.resetModules();
  second = await windowOf({ name: 'second' });
}, STORE_IMPORT_TIMEOUT_MS * 2);

beforeEach(async () => {
  runs = createLeadRuns();
  bus = memoryBus();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace: harborline });
  await insertWorkspace({ db, workspace: northwind });
  resetStorySpies();
  runs.install({ modules });
  for (const window of [main, second]) {
    window.store.setState(window.store.getInitialState(), true);
  }
  await showWorkspace({ window: main, workspaceId: northwind.id });
  await showWorkspace({ window: second, workspaceId: harborline.id });
});

afterEach(async () => {
  main.stop();
  second.stop();
  await vi.waitFor(() => {
    runs.endAll();
    for (const { store } of [main, second]) {
      const live = Object.values(store.getState().agentTurnState).filter(
        (turn) => turn?.kind === 'running' || turn?.kind === 'starting',
      );
      expect(live).toEqual([]);
    }
  }, WAIT);
});

describe('a Lead in a second window, while the main window shows another workspace', () => {
  it('works there: one turn for one message, and its agents start', async () => {
    await main.start();
    await second.start();
    await makeLeadIn({ window: second });

    await askAndDelegate({ window: second });

    expect(second.store.getState().agentTurnState[leadId]?.kind).toBe('idle');
    expect(main.store.getState().agentTurnState).toEqual({});
    await ticksPass();
    expect(runs.leadTurns()).toHaveLength(1);
    expect(await treeNow()).toEqual({ phase: 'waiting', blockedReason: null });
  });

  it('picks its work up once after a crash, never in both windows', async () => {
    await main.start();
    await second.start();
    await makeLeadIn({ window: second });
    await askAndDelegate({ window: second });
    await crash();

    await showWorkspace({ window: main, workspaceId: northwind.id });
    await showWorkspace({ window: second, workspaceId: harborline.id });
    await Promise.all([main.start(), second.start()]);

    await vi.waitFor(() => expect(runs.leadTurns()).toHaveLength(2), WAIT);
    await ticksPass();
    expect(runs.leadTurns()).toHaveLength(2);
    expect(second.store.getState().agentTurnState[leadId]?.kind).toBe('running');
    expect(main.store.getState().agentTurnState).toEqual({});
  });

  it('is picked up once after a crash when both windows show its workspace', async () => {
    await main.start();
    await second.start();
    await makeLeadIn({ window: second });
    await askAndDelegate({ window: second });
    await crash();

    await showWorkspace({ window: main, workspaceId: harborline.id });
    await showWorkspace({ window: second, workspaceId: harborline.id });
    await Promise.all([main.start(), second.start()]);

    await vi.waitFor(() => expect(runs.leadTurns()).toHaveLength(2), WAIT);
    await ticksPass();
    expect(runs.leadTurns()).toHaveLength(2);
  });

  it('gets a message sent while the window before still holds the Lead', async () => {
    await main.start();
    await second.start();
    await makeLeadIn({ window: second });
    await writeToLead({ window: second });
    await vi.waitFor(() => expect(runs.leadTurns()).toHaveLength(1), WAIT);
    runs.endRun({
      runId: runs.leadTurns()[0]?.runId ?? '',
      text: 'The export drifts by one cent.',
    });
    await vi.waitFor(async () => expect((await treeNow()).phase).toBe('answering'), WAIT);
    await vi.waitFor(
      () => expect(second.store.getState().agentTurnState[leadId]?.kind).toBe('idle'),
      WAIT,
    );
    await storySqlite().execute(
      "UPDATE auto_trees SET scheduler_owner = 'window-before', owner_lease_expires_at = ?",
      [Date.now() + 500],
    );

    await writeToLead({ window: second });

    await vi.waitFor(() => expect(runs.leadTurns()).toHaveLength(2), WAIT);
    await ticksPass();
    expect(runs.leadTurns()).toHaveLength(2);
  });

  it('stops for good when that window closes', async () => {
    await main.start();
    await second.start();
    await makeLeadIn({ window: second });
    await askAndDelegate({ window: second });

    await second.store.getState().setCurrentWorkspace({ id: null });
    second.stop();
    await ticksPass();

    expect(await treeNow()).toEqual({ phase: 'stopped', blockedReason: null });
    expect(runs.leadTurns()).toHaveLength(1);
  });
});

describe('a Lead of a workspace no window shows, cut by a crash', () => {
  it('waits untouched until its workspace is opened, then picks its work up once', async () => {
    await main.start();
    await showWorkspace({ window: main, workspaceId: harborline.id });
    await makeLeadIn({ window: main });
    await askAndDelegate({ window: main });
    await crash();
    await showWorkspace({ window: main, workspaceId: northwind.id });
    await main.start();
    await ticksPass();
    expect(runs.leadTurns()).toHaveLength(1);
    expect((await treeNow()).blockedReason).toBeNull();

    await main.store.getState().setCurrentWorkspace({ id: harborline.id });

    await vi.waitFor(() => expect(runs.leadTurns()).toHaveLength(2), WAIT);
    await ticksPass();
    expect(runs.leadTurns()).toHaveLength(2);
  });
});
