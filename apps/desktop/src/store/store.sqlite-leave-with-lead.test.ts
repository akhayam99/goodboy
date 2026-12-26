import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getAutoTree,
  getAutoTreeByRootAgent,
  insertProject,
  insertSessionMount,
  insertWorkspace,
  listAutoDelegations,
} from '@goodboy/db';
import { nextWorkspaceId, TEST_NOW } from '@goodboy/types/testing';
import {
  brandId,
  type AgentId,
  type AutoTreeId,
  type MountId,
  type ProjectId,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
} from '@goodboy/types';
import { stopWork } from './runtime/live-work/stopWork';
import { clearedWorkspaceState } from './slices/workspaces/clearedWorkspaceState';
import { summarizerQueues } from './slices/turn/turnHelpers';
import {
  buildStoryProject,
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

type Spawn = {
  readonly runId: ProviderRunId;
  readonly deliveryId?: string;
  readonly confinedRole?: string;
  readonly prompt?: string;
};

type Started = Readonly<{ runId: string; role: string; prompt: string }>;

const runs = {
  deliveries: new Map<string, string>(),
  live: new Set<string>(),
  ends: new Map<string, () => void>(),
  texts: new Map<string, string>(),
  started: new Array<Started>(),
};

let useAppStore: StoryStore;
let startAutoRuntime: typeof import('./runtime/auto/startAutoRuntime').startAutoRuntime;
let stopRuntime: () => void = () => undefined;
let sessionId: SessionId;
let leadId: AgentId;
let treeId: AutoTreeId;

type RunParams = {
  readonly runId: string;
};

type EndParams = RunParams & {
  readonly text: string;
};

const endRun = ({ runId, text }: EndParams): void => {
  runs.texts.set(runId, text);
  runs.live.delete(runId);
  runs.ends.get(runId)?.();
};

const heldRun = (spawn: Spawn): AsyncIterable<TurnEvent> => {
  const { runId } = spawn;
  runs.deliveries.set(spawn.deliveryId ?? runId, runId);
  runs.live.add(runId);
  runs.started.push({ runId, role: spawn.confinedRole ?? '', prompt: spawn.prompt ?? '' });
  const ended = new Promise<void>((resolve) => {
    runs.ends.set(runId, resolve);
  });
  return (async function* stream(): AsyncIterable<TurnEvent> {
    await ended;
    const delta = runs.texts.get(runId) ?? '';
    if (delta !== '') {
      yield { kind: 'assistant_text', runId, delta, at: TEST_NOW };
    }
  })();
};

const leadTurns = (): ReadonlyArray<Started> =>
  runs.started.filter((started) => started.role === 'auto');

const ticksPass = async (): Promise<void> => {
  const { tauriDatabase } = await import('../shared/lib/db');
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

const attachLedgerCore = async (): Promise<void> => {
  const project = buildStoryProject({
    id: brandId<ProjectId>({ value: 'project-ledger-core' }),
    workspaceId: harborline.id,
    name: 'ledger-core',
    kind: 'repo',
    rootPath: '/work/harborline/ledger-core',
  });
  await insertProject({ db: storySqlite(), project });
  await insertSessionMount({
    db: storySqlite(),
    mount: {
      id: brandId<MountId>({ value: 'mount-ledger-core' }),
      sessionId,
      projectId: project.id,
      worktreePath: '/work/harborline/ledger-core/.goodboy/worktrees/export',
      lastWorktreePath: null,
      branch: 'ak/ledger-export',
      baseBranch: 'main',
      parallelIndex: 0,
      mountName: 'ledger-core',
      repoSlug: null,
      isAttached: true,
      diskState: 'present',
      revision: 0,
      branchOrigin: 'created',
      createdAt: TEST_NOW,
      updatedAt: TEST_NOW,
    },
  });
  useAppStore.setState({ projects: [project] });
};

const DELEGATE = `Two agents will look.\n<<auto>>${JSON.stringify({
  action: 'delegate',
  requestId: 'r1',
  children: [
    { role: 'scout', task: 'map the ledger export', reason: 'orientation' },
    { role: 'investigator', task: 'find why the export drifts', reason: 'cause' },
  ],
})}<</auto>>`;

const startLeadWithTwoAgents = async (): Promise<void> => {
  const { session } = await useAppStore.getState().createSession({
    workspaceId: harborline.id,
    goal: 'Reconcile the ledger export',
  });
  sessionId = session.id;
  await attachLedgerCore();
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
  await vi.waitFor(() => expect(leadTurns()).toHaveLength(1), WAIT);
  const tree = await getAutoTreeByRootAgent({ db: storySqlite(), rootAgentId: leadId });
  treeId = brandId<AutoTreeId>({ value: tree?.id ?? '' });
  endRun({ runId: leadTurns()[0]?.runId ?? '', text: DELEGATE });
  await vi.waitFor(() => expect(runs.started).toHaveLength(3), WAIT);
  await vi.waitFor(async () => expect((await treeNow()).phase).toBe('waiting'), WAIT);
};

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
  ({ startAutoRuntime } = await import('./runtime/auto/startAutoRuntime'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  runs.deliveries.clear();
  runs.live.clear();
  runs.ends.clear();
  runs.texts.clear();
  runs.started.length = 0;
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
  const routing = await import('../features/providers/routing');
  vi.mocked(routing.resolveProviderForTurn).mockResolvedValue({
    selectedProvider: 'anthropic',
    selectedModel: 'claude-sonnet-4-5',
    reason: 'preferred',
    fallbackUsed: false,
  });
  storySpies.scratchDirPrepare.mockResolvedValue('/tmp/goodboy-root/scratch/harborline');
  stubStoryInvoke({ workspaces_with_unread: [], workflow_list: [], step_def_list: [] });
  storySpies.cancelTurn.mockImplementation(async (runId: unknown) => {
    endRun({ runId: String(runId), text: '' });
  });
  storySpies.listLiveRunIds.mockImplementation(async () => new Set(runs.live));
  storySpies.runTurn.mockImplementation(heldRun);
  const turn = await import('../features/chat/turn');
  vi.mocked(turn.lookupDeliveryRun).mockImplementation(async ({ deliveryId }) => {
    const runId = runs.deliveries.get(deliveryId);
    return runId === undefined ? null : { runId, isLive: runs.live.has(runId) };
  });
  await startLeadWithTwoAgents();
});

afterEach(async () => {
  stopRuntime();
  for (const runId of [...runs.live]) {
    endRun({ runId, text: '' });
  }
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
  expect({ turns: leadTurns().length, tree: await treeNow() }).toEqual({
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
    const before = leadTurns().length;

    await useAppStore.getState().continueStoppedAgent({ sessionId, agentId: leadId });

    await vi.waitFor(() => expect(leadTurns()).toHaveLength(before + 1), WAIT);
    const prompt = leadTurns().at(-1)?.prompt ?? '';
    expect(prompt).toContain('map the ledger export');
    expect(prompt).toContain('find why the export drifts');
  });
});

describe('a Lead cut by an update or a crash', () => {
  it('recovers its own work at the next start, as the docs say', async () => {
    stopRuntime();
    runs.live.clear();
    await storySqlite().execute('UPDATE auto_trees SET owner_lease_expires_at = 0');

    await startAppAgain();

    await vi.waitFor(() => expect(leadTurns()).toHaveLength(2), WAIT);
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
