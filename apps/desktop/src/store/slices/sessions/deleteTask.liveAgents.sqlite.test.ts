import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertAgent, insertAutoTree, insertWorkspace } from '@goodboy/db';
import { nextWorkspaceId, TEST_NOW } from '@goodboy/types/testing';
import {
  brandId,
  type Agent,
  type AgentId,
  type AutoTreeId,
  type ProviderRunId,
  type SessionId,
} from '@goodboy/types';
import {
  buildStoryAgent,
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
} from '../../storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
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

const workspace = buildStoryWorkspace({
  id: nextWorkspaceId(),
  name: 'Harborline',
  slug: 'harborline',
});

const TREE = brandId<AutoTreeId>({ value: 'tree-ledger-export' });
const LEAD = brandId<AgentId>({ value: 'agent-lead' });
const IMPLEMENTER = brandId<AgentId>({ value: 'agent-implementer' });
const TESTER = brandId<AgentId>({ value: 'agent-tester' });
const AGENT_IDS: ReadonlyArray<AgentId> = [LEAD, IMPLEMENTER, TESTER];

let useAppStore: StoryStore;
let startAutoRuntime: typeof import('../../runtime/auto/startAutoRuntime').startAutoRuntime;
let sessionId: SessionId;
let liveRuns: Set<string>;
let stopRuntime: () => void = () => undefined;

type AgentParams = {
  readonly agentId: AgentId;
};

const runOf = ({ agentId }: AgentParams): ProviderRunId =>
  brandId<ProviderRunId>({ value: `run-${agentId}` });

type SessionParams = {
  readonly id: SessionId;
};

const deletedAtOf = async ({ id }: SessionParams): Promise<number | null | undefined> =>
  (
    await rowsOf<{ deleted_at: number | null }>({
      sql: 'SELECT deleted_at FROM sessions WHERE id = ?',
      params: [id],
    })
  )[0]?.deleted_at;

const treeState = async () =>
  (
    await rowsOf<{ phase: string; stop_state: string }>({
      sql: 'SELECT phase, stop_state FROM auto_trees WHERE id = ?',
      params: [TREE],
    })
  )[0];

const boardIds = (): ReadonlyArray<string> =>
  useAppStore.getState().sessions.map((session) => session.id);

const createSession = async (): Promise<SessionId> => {
  const { session } = await useAppStore.getState().createSession({
    workspaceId: workspace.id,
    goal: 'Reconcile the Harborline ledger export',
  });
  return session.id;
};

const seedAgents = async (): Promise<ReadonlyArray<Agent>> => {
  const agents: Agent[] = [];
  for (const [ordinal, id] of AGENT_IDS.entries()) {
    const agent = buildStoryAgent({ id, sessionId, ordinal, name: id, status: 'running' });
    await insertAgent(storySqlite(), agent);
    agents.push(agent);
  }
  return agents;
};

const seedLead = async (): Promise<void> => {
  const agents = await seedAgents();
  await insertAutoTree({
    db: storySqlite(),
    tree: {
      id: TREE,
      rootAgentId: LEAD,
      sessionId,
      primaryMountId: null,
      capUsd: 5,
      nowMs: Date.now(),
    },
  });
  await storySqlite().execute(
    `UPDATE auto_trees SET phase = 'deciding', active_run_id = ? WHERE id = ?`,
    [runOf({ agentId: LEAD }), TREE],
  );
  useAppStore.setState((state) => ({
    sessions: state.sessions.map((session) =>
      session.id === sessionId
        ? {
            ...session,
            state: { kind: 'running', runId: runOf({ agentId: TESTER }), startedAt: TEST_NOW },
          }
        : session,
    ),
    sessionPhaseRuns: { ...state.sessionPhaseRuns, [sessionId]: agents },
    agentTurnState: Object.fromEntries(
      AGENT_IDS.map((agentId) => [
        agentId,
        { kind: 'running', runId: runOf({ agentId }), startedAt: TEST_NOW },
      ]),
    ),
  }));
  liveRuns = new Set(AGENT_IDS.map((agentId) => runOf({ agentId })));
};

beforeAll(async () => {
  useAppStore = await importStore();
  ({ startAutoRuntime } = await import('../../runtime/auto/startAutoRuntime'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await insertWorkspace({ db: await openStorySqlite(), workspace });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    projects: [],
    sessions: [],
    archivedSessions: {},
    ...connectedAnthropicState(),
  });
  storySpies.scratchDirPrepare.mockResolvedValue('/tmp/goodboy-root/scratch/harborline');
  stubStoryInvoke({ workspaces_with_unread: [], workflows_for_session: [] });
  liveRuns = new Set();
  storySpies.listLiveRunIds.mockImplementation(async () => new Set(liveRuns));
  storySpies.cancelTurn.mockImplementation(async (runId) => {
    liveRuns.delete(String(runId));
  });
  sessionId = await createSession();
  await seedLead();
  stopRuntime = await startAutoRuntime({ isEnabled: false });
});

afterEach(() => {
  stopRuntime();
});

describe('deleting a session with a Lead and several agents at work', () => {
  it('stops the Lead and every agent before the session is deleted', async () => {
    let liveAtPurge: ReadonlyArray<string> | null = null;
    const unsubscribe = useAppStore.subscribe((state) => {
      if (liveAtPurge === null && !state.sessions.some((session) => session.id === sessionId)) {
        liveAtPurge = [...liveRuns];
      }
    });

    await useAppStore.getState().deleteTask(sessionId);
    unsubscribe();

    expect([...liveRuns]).toEqual([]);
    expect(liveAtPurge).toEqual([]);
    expect(await treeState()).toEqual({ phase: 'stopped', stop_state: 'confirmed' });
    expect(await deletedAtOf({ id: sessionId })).not.toBeNull();
    expect(boardIds()).toEqual([]);
  });

  it('keeps the session and its folder when an agent does not stop, then deletes it on a second try', async () => {
    const stuck = runOf({ agentId: IMPLEMENTER });
    storySpies.cancelTurn.mockImplementation(async (runId) => {
      if (runId === stuck) {
        throw new Error('kill refused');
      }
      liveRuns.delete(String(runId));
    });

    await expect(useAppStore.getState().deleteTask(sessionId)).rejects.toThrow(
      "An agent didn't stop",
    );

    expect(boardIds()).toEqual([sessionId]);
    expect(await deletedAtOf({ id: sessionId })).toBeNull();
    expect(storySpies.scratchDirRemove).not.toHaveBeenCalled();
    expect(useAppStore.getState().agentTurnState[IMPLEMENTER]?.kind).toBe('running');

    storySpies.cancelTurn.mockImplementation(async (runId) => {
      liveRuns.delete(String(runId));
    });
    await useAppStore.getState().deleteTask(sessionId);

    expect([...liveRuns]).toEqual([]);
    expect(await deletedAtOf({ id: sessionId })).not.toBeNull();
    expect(boardIds()).toEqual([]);
  });

  it('keeps the session when its Lead does not stop', async () => {
    storySpies.cancelTurn.mockRejectedValue(new Error('kill refused'));

    await expect(useAppStore.getState().deleteTask(sessionId)).rejects.toThrow(
      'Some agents of this Auto tree are still running. Delete this session again to retry.',
    );

    expect(boardIds()).toEqual([sessionId]);
    expect(await deletedAtOf({ id: sessionId })).toBeNull();
  });

  it('closes a Lead that waits with no run, so nothing it queued can start', async () => {
    liveRuns.clear();
    useAppStore.setState({ agentTurnState: {} });
    await storySqlite().execute(
      `UPDATE auto_trees SET phase = 'waiting', active_run_id = NULL WHERE id = ?`,
      [TREE],
    );

    await useAppStore.getState().deleteTask(sessionId);

    expect(await treeState()).toEqual({ phase: 'stopped', stop_state: 'confirmed' });
    expect(await deletedAtOf({ id: sessionId })).not.toBeNull();
  });

  it('deletes a session whose stored run already ended, though there is nothing to cancel', async () => {
    liveRuns.clear();
    useAppStore.setState({ agentTurnState: {}, sessionPhaseRuns: {} });
    storySpies.cancelTurn.mockRejectedValue(new Error('run not found'));

    await useAppStore.getState().deleteTask(sessionId);

    expect(storySpies.cancelTurn).toHaveBeenCalledWith(runOf({ agentId: TESTER }));
    expect(await deletedAtOf({ id: sessionId })).not.toBeNull();
    expect(boardIds()).toEqual([]);
  });

  it('waits for the Lead runtime instead of deleting a session it cannot stop', async () => {
    stopRuntime();

    await expect(useAppStore.getState().deleteTask(sessionId)).rejects.toThrow(
      'The Lead is still starting',
    );

    expect(boardIds()).toEqual([sessionId]);
    expect(await deletedAtOf({ id: sessionId })).toBeNull();
  });
});

type Gate = {
  readonly open: () => void;
  readonly opened: Promise<void>;
};

const gate = (): Gate => {
  let open: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { open: () => open(), opened };
};

type ScoutParams = {
  readonly sessionId: SessionId;
  readonly runId?: ProviderRunId;
};

const insertScout = async ({ sessionId: owner, runId }: ScoutParams): Promise<Agent> => {
  const scout = buildStoryAgent({
    id: brandId<AgentId>({ value: `scout-of-${owner}` }),
    sessionId: owner,
    ordinal: 0,
    name: 'Scout',
    status: runId === undefined ? 'pending' : 'running',
  });
  return insertAgent(storySqlite(), {
    ...scout,
    ...(runId !== undefined && { providerRunId: runId }),
  });
};

describe('deleting a session whose agent this window does not see at work', () => {
  it('stops a run another window started', async () => {
    const quiet = await createSession();
    const run = brandId<ProviderRunId>({ value: 'run-other-window' });
    await insertScout({ sessionId: quiet, runId: run });
    liveRuns.add(run);

    await useAppStore.getState().deleteTask(quiet);

    expect(liveRuns.has(run)).toBe(false);
    expect(await deletedAtOf({ id: quiet })).not.toBeNull();
  });

  it('keeps the session when the live runs cannot be read', async () => {
    const quiet = await createSession();
    await insertScout({
      sessionId: quiet,
      runId: brandId<ProviderRunId>({ value: 'run-unread' }),
    });
    storySpies.listLiveRunIds.mockRejectedValue(new Error('registry not ready'));

    await expect(useAppStore.getState().deleteTask(quiet)).rejects.toThrow("An agent didn't stop");

    expect(await deletedAtOf({ id: quiet })).toBeNull();
  });
});

describe('deleting a session while a message is on its way', () => {
  const sendTo = async (id: SessionId): Promise<unknown> => {
    const agent = await insertScout({ sessionId: id });
    useAppStore.setState((state) => ({
      sessionPhaseRuns: { ...state.sessionPhaseRuns, [id]: [agent] },
    }));
    return useAppStore.getState().sendTurn({
      sessionId: id,
      agentId: agent.id,
      content: 'Also list the migrations.',
      origin: 'operator',
    });
  };

  it('never starts the agent when the session is gone before the start', async () => {
    const quiet = await createSession();
    const routed = gate();
    const reached = gate();
    const routing = await import('../../../features/providers/routing');
    const route = vi.mocked(routing.resolveProviderForTurn);
    const original = route.getMockImplementation();
    route.mockImplementationOnce(async (...args) => {
      reached.open();
      await routed.opened;
      if (original === undefined) {
        throw new Error('routing is not mocked');
      }
      return original(...args);
    });

    const turn = sendTo(quiet).catch(() => undefined);
    await reached.opened;
    await storySqlite().execute('UPDATE sessions SET deleted_at = ? WHERE id = ?', [1, quiet]);
    routed.open();
    await turn;

    expect(storySpies.turnSpawn).not.toHaveBeenCalled();
  });

  it('stops the agent when the session goes while its process starts', async () => {
    const quiet = await createSession();
    const spawned = gate();
    const reached = gate();
    storySpies.turnSpawn.mockImplementationOnce(async () => {
      reached.open();
      await spawned.opened;
    });
    storySpies.runTurn.mockImplementationOnce(async function* () {});
    storySpies.cancelTurn.mockClear();

    const turn = sendTo(quiet).catch(() => undefined);
    await reached.opened;
    await storySqlite().execute('UPDATE sessions SET deleted_at = ? WHERE id = ?', [1, quiet]);
    spawned.open();
    await turn;

    await vi.waitFor(() => expect(storySpies.cancelTurn).toHaveBeenCalledTimes(1));
  });
});

describe('deleting several sessions while one keeps working', () => {
  it('deletes the idle one, keeps the busy one and says why', async () => {
    const idle = await createSession();
    storySpies.cancelTurn.mockRejectedValue(new Error('kill refused'));

    await useAppStore.getState().bulkDeleteTask([sessionId, idle]);

    expect(boardIds()).toEqual([sessionId]);
    expect(await deletedAtOf({ id: sessionId })).toBeNull();
    expect(await deletedAtOf({ id: idle })).not.toBeNull();
    await vi.waitFor(() =>
      expect(useAppStore.getState().notifications).toContainEqual(
        expect.objectContaining({
          title: "Couldn't delete 1 of 2 sessions",
          body: expect.stringContaining('still running'),
          sessionId,
        }),
      ),
    );
  });
});
