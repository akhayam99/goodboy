import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  insertAgent,
  insertSession,
  insertTurnEvent,
  insertWorkspace,
  listAgentsForSessions,
} from '@goodboy/db';
import {
  brandId,
  type Agent,
  type AgentId,
  type ProviderRunId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import {
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  STORY_NOW,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../storyHarness';
import { watchLiveRuns } from './index';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../../features/chat/turn', async () =>
  (await import('../../../storyHarness')).turnModuleMock(),
);
vi.mock('../../../../features/permissions/permissions', async () =>
  (await import('../../../storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../../features/providers/providers', async () =>
  (await import('../../../storyHarness')).providersModuleMock(),
);
vi.mock('../../../../features/providers/routing', async () =>
  (await import('../../../storyHarness')).routingModuleMock(),
);
vi.mock('../../../../features/budget/budget', async () =>
  (await import('../../../storyHarness')).budgetModuleMock(),
);
vi.mock('../../../../features/workflows/workflows', async () =>
  (await import('../../../storyHarness')).workflowsModuleMock(),
);
vi.mock('../../../../features/worktree/worktree', async () =>
  (await import('../../../storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../../shared/lib/repo', async () =>
  (await import('../../../storyHarness')).repoModuleMock(),
);

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const SESSION_ID = brandId<SessionId>({ value: 'session-ledger' });
const CHECK_MS = 15_000;

let useAppStore: StoryStore;
let stopWatch: (() => void) | null = null;
let liveRunIds: string[] = [];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type SeedParams = {
  readonly id: string;
  readonly runId: string;
  readonly status: 'running' | 'failed' | 'completed';
};

const seedAgent = async ({ id, runId, status }: SeedParams): Promise<void> => {
  await insertAgent(storySqlite(), {
    id: brandId<AgentId>({ value: id }),
    sessionId: SESSION_ID,
    ordinal: 0,
    name: 'implementer',
    status,
    providerRunId: brandId<ProviderRunId>({ value: runId }),
  });
};

const loadAgents = async (): Promise<ReadonlyArray<Agent>> => {
  const agents = (await listAgentsForSessions(storySqlite(), [SESSION_ID])).get(SESSION_ID) ?? [];
  useAppStore.setState({ sessionPhaseRuns: { [SESSION_ID]: agents } });
  return agents;
};

const dbStatusOf = async (id: string): Promise<string | undefined> =>
  (await listAgentsForSessions(storySqlite(), [SESSION_ID]))
    .get(SESSION_ID)
    ?.find((agent) => agent.id === id)?.status;

const storeStatusOf = (id: string): string | undefined =>
  useAppStore.getState().sessionPhaseRuns[SESSION_ID]?.find((agent) => agent.id === id)?.status;

const turnKindOf = ({ id }: { readonly id: string }): string | undefined =>
  useAppStore.getState().agentTurnState[brandId<AgentId>({ value: id })]?.kind;

const startWatch = (): void => {
  stopWatch = watchLiveRuns({
    get: useAppStore.getState,
    set: (update) => useAppStore.setState(update),
    subscribe: useAppStore.subscribe,
  });
};

const tick = async (): Promise<void> => {
  await vi.advanceTimersByTimeAsync(CHECK_MS);
};

const holdAdmission = async ({ id, runId }: { id: string; runId: string }): Promise<void> => {
  const now = Date.now();
  await storySqlite().execute(
    `INSERT INTO turn_admissions
       (id, agent_id, run_id, owner_launch, claimed_at, created_at, updated_at)
     VALUES (?, ?, ?, 'launch-story', ?, ?, ?)`,
    [id, id, runId, now, now, now],
  );
};

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
  liveRunIds = [];
  await resetStoryStore();
  sessionStorage.clear();
  storySpies.cancelTurn.mockClear();
  stubStoryInvoke({ turn_list_live: () => liveRunIds });
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' }),
  });
  await insertSession(
    db,
    buildStorySession({ id: SESSION_ID, workspaceId: WORKSPACE_ID, goal: 'Reconcile the ledger' }),
  );
});

afterEach(() => {
  stopWatch?.();
  stopWatch = null;
  vi.useRealTimers();
});

describe('watchLiveRuns', () => {
  it('starts no timer while nothing runs', async () => {
    await seedAgent({ id: 'agent-done', runId: 'run-done', status: 'completed' });
    await loadAgents();

    startWatch();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('starts a timer when an agent runs and clears it once the work ends', async () => {
    startWatch();
    expect(vi.getTimerCount()).toBe(0);

    await seedAgent({ id: 'agent-live', runId: 'run-live', status: 'running' });
    liveRunIds = ['run-live'];
    await loadAgents();
    expect(vi.getTimerCount()).toBe(1);

    await storySqlite().execute("UPDATE agents SET status = 'completed' WHERE id = 'agent-live'");
    await loadAgents();
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops a running agent whose process is gone and shows the session at rest', async () => {
    await seedAgent({ id: 'agent-ghost', runId: 'run-ghost', status: 'running' });
    await loadAgents();
    startWatch();

    await tick();

    expect(await dbStatusOf('agent-ghost')).toBe('stopped');
    expect(storeStatusOf('agent-ghost')).toBe('stopped');
    expect(turnKindOf({ id: 'agent-ghost' })).toBe('idle');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps an agent whose run is live', async () => {
    await seedAgent({ id: 'agent-live', runId: 'run-live', status: 'running' });
    liveRunIds = ['run-live'];
    await loadAgents();
    startWatch();

    await tick();

    expect(await dbStatusOf('agent-live')).toBe('running');
    expect(storySpies.cancelTurn).not.toHaveBeenCalled();
  });

  it('keeps an agent whose admission is still held', async () => {
    await seedAgent({ id: 'agent-spawning', runId: 'run-spawning', status: 'running' });
    await holdAdmission({ id: 'agent-spawning', runId: 'run-spawning' });
    await loadAgents();
    startWatch();

    await tick();

    expect(await dbStatusOf('agent-spawning')).toBe('running');
    expect(storeStatusOf('agent-spawning')).toBe('running');
  });

  it('keeps an agent with an undecided permission ask and shows it blocked', async () => {
    await seedAgent({ id: 'agent-asking', runId: 'run-asking', status: 'running' });
    await insertTurnEvent(storySqlite(), {
      id: 'event-asking',
      sessionId: SESSION_ID,
      agentId: brandId<AgentId>({ value: 'agent-asking' }),
      event: {
        kind: 'permission_request',
        runId: brandId<ProviderRunId>({ value: 'run-asking' }),
        toolUseId: 'tool-asking',
        toolName: 'Bash',
        input: { command: 'pnpm test' },
        at: STORY_NOW,
      },
    });
    await loadAgents();
    startWatch();

    await tick();

    expect(await dbStatusOf('agent-asking')).toBe('running');
    expect(turnKindOf({ id: 'agent-asking' })).toBe('blocked');
  });

  it('cancels a live run under a failed row on the second look, not the first', async () => {
    await seedAgent({ id: 'agent-running', runId: 'run-other', status: 'running' });
    await seedAgent({ id: 'agent-failed', runId: 'run-orphan', status: 'failed' });
    liveRunIds = ['run-other', 'run-orphan'];
    await loadAgents();
    startWatch();

    await tick();
    expect(storySpies.cancelTurn).not.toHaveBeenCalled();

    await tick();
    expect(storySpies.cancelTurn).toHaveBeenCalledTimes(1);
    expect(storySpies.cancelTurn).toHaveBeenCalledWith('run-orphan');
    expect(await dbStatusOf('agent-running')).toBe('running');
  });

  it('adopts the row another window already stopped, without settling it twice', async () => {
    await seedAgent({ id: 'agent-ghost', runId: 'run-ghost', status: 'running' });
    await loadAgents();
    await storySqlite().execute(
      "UPDATE agents SET status = 'stopped', stopped_by = 'app' WHERE id = 'agent-ghost'",
    );
    startWatch();

    await tick();

    expect(storeStatusOf('agent-ghost')).toBe('stopped');
    expect(storySpies.cancelTurn).not.toHaveBeenCalled();
  });
});
