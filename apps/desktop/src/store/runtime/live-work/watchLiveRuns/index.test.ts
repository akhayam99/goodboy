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
import { bindTurnAgent, markTurnActive, markTurnSettled } from '../../../slices/turn/turnSettled';
import { reattachLiveTurn } from '../../../slices/turn/reattachLiveTurn';
import type { TurnOwner } from '../../../../features/chat/turnCursor';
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
vi.mock('../../../../features/chat/turn', async () => ({
  ...(await import('../../../storyHarness')).turnModuleMock(),
  attachTurn: () =>
    (async function* () {
      yield* [];
    })(),
}));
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
const OLD_ADMISSION_MS = 121_000;
const SETTLE_CEILING_MS = 5 * 60 * 1000;
const WRITING = brandId<AgentId>({ value: 'agent-writing' });
const OWNER = {
  agentId: WRITING,
  sessionId: SESSION_ID,
  workspaceId: WORKSPACE_ID,
  workflowRunId: null,
  stepRole: 'implementer',
  provider: 'anthropic',
  model: 'claude-sonnet-5',
  effort: 'high',
  route: null,
  startedAt: STORY_NOW,
  workingDir: '/tmp/ledger-core',
  mountId: null,
} satisfies TurnOwner;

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

type EndedAttemptParams = {
  readonly childId: string;
  readonly runId: string;
  readonly outcome: 'completed' | 'blocked';
};

const seedEndedAttempt = async ({ childId, runId, outcome }: EndedAttemptParams): Promise<void> => {
  const db = storySqlite();
  await seedAgent({ id: 'agent-lead', runId: 'run-lead', status: 'completed' });
  await db.execute(
    `INSERT INTO auto_trees (id, root_agent_id, session_id, cap_usd, created_at, updated_at, hard_deadline_at)
     VALUES ('tree-1', 'agent-lead', ?, 5, 1, 1, 9)`,
    [SESSION_ID],
  );
  await db.execute(
    `INSERT INTO auto_delegations
       (id, tree_id, generation, request_id, request_hash, batch_id, slot, child_agent_id,
        first_attempt_id, role, request_json, target_json, routing_json, state, deadline_at, created_at)
     VALUES ('delegation-1', 'tree-1', 1, 'request-1', 'hash', 'batch-1', 0, ?, 'attempt-1',
             'scout', '{}', '{}', '{}', 'running', 9, 1)`,
    [childId],
  );
  await db.execute(
    `INSERT INTO auto_attempts
       (id, delegation_id, tree_id, generation, ordinal, state, outcome, run_id, started_at, ended_at)
     VALUES ('attempt-1', 'delegation-1', 'tree-1', 1, 1, 'ended', ?, ?, 1, 2)`,
    [outcome, runId],
  );
};

const withoutRunId = ({ runId: _runId, ...rest }: Agent): Agent => rest;

const loadAgents = async (): Promise<ReadonlyArray<Agent>> => {
  const agents = (await listAgentsForSessions(storySqlite(), [SESSION_ID])).get(SESSION_ID) ?? [];
  useAppStore.setState({ sessionPhaseRuns: { [SESSION_ID]: agents } });
  return agents;
};

const dbStatusOf = async (id: string): Promise<string | undefined> =>
  (await listAgentsForSessions(storySqlite(), [SESSION_ID]))
    .get(SESSION_ID)
    ?.find((agent) => agent.id === id)?.status;

const storeAgentOf = (id: string): Agent | undefined =>
  useAppStore.getState().sessionPhaseRuns[SESSION_ID]?.find((agent) => agent.id === id);

const storeStatusOf = (id: string): string | undefined => storeAgentOf(id)?.status;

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
  markTurnSettled({ agentId: WRITING });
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

  it.each([
    ['completed', 'completed', undefined],
    ['blocked', 'stopped', 'blocked'],
  ] as const)(
    'closes an agent whose run was taken as %s with the state its work has',
    async (outcome, status, stoppedBy) => {
      await seedAgent({ id: 'agent-ghost', runId: 'run-ghost', status: 'running' });
      await seedEndedAttempt({ childId: 'agent-ghost', runId: 'run-ghost', outcome });
      await loadAgents();
      startWatch();

      await tick();

      expect(await dbStatusOf('agent-ghost')).toBe(status);
      expect(storeStatusOf('agent-ghost')).toBe(status);
      expect(storeAgentOf('agent-ghost')?.stoppedBy).toBe(stoppedBy);
      expect(turnKindOf({ id: 'agent-ghost' })).toBe('idle');
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  describe('a new run started by another window right after the stop', () => {
    const startsElsewhere = (status: 'running' | 'completed'): void => {
      const db = storySqlite();
      const transaction = db.transaction.bind(db);
      vi.spyOn(db, 'transaction').mockImplementationOnce(async (params) => {
        const outcome = await transaction(params);
        await db.execute(
          `UPDATE agents SET status = ?, provider_run_id = 'run-new', stopped_at = NULL,
             stopped_by = NULL WHERE id = 'agent-ghost'`,
          [status],
        );
        liveRunIds = status === 'running' ? ['run-new'] : [];
        return outcome;
      });
    };

    it('shows the new run at work, never stopped', async () => {
      await seedAgent({ id: 'agent-ghost', runId: 'run-ghost', status: 'running' });
      await loadAgents();
      startsElsewhere('running');
      startWatch();

      await tick();

      expect(storeAgentOf('agent-ghost')).toMatchObject({ status: 'running', runId: 'run-new' });
      expect(storeAgentOf('agent-ghost')?.stoppedBy).toBeUndefined();
      expect(
        useAppStore.getState().agentTurnState[brandId<AgentId>({ value: 'agent-ghost' })],
      ).toMatchObject({ kind: 'running', runId: 'run-new' });
    });

    it('gives the ending of the new run to the new run', async () => {
      await seedAgent({ id: 'agent-ghost', runId: 'run-ghost', status: 'running' });
      await loadAgents();
      startsElsewhere('completed');
      startWatch();

      await tick();

      expect(storeAgentOf('agent-ghost')).toMatchObject({ status: 'completed', runId: 'run-new' });
      expect(turnKindOf({ id: 'agent-ghost' })).toBe('idle');
    });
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

  describe('a run another window started', () => {
    const takeStoredRowInThisWindow = async (): Promise<void> => {
      const stored =
        (await listAgentsForSessions(storySqlite(), [SESSION_ID])).get(SESSION_ID) ?? [];
      const old = stored.map((agent) => ({
        ...agent,
        status: 'completed' as const,
        runId: brandId<ProviderRunId>({ value: 'run-old' }),
      }));
      useAppStore.setState({ sessionPhaseRuns: { [SESSION_ID]: old } });
      storySpies.invokeAgentList.mockResolvedValue(stored);
      await useAppStore.getState().refreshRunState({ sessionId: SESSION_ID });
    };

    it('carries the run id of the stored row into this window', async () => {
      await seedAgent({ id: 'agent-elsewhere', runId: 'run-elsewhere', status: 'running' });
      await takeStoredRowInThisWindow();

      const row = useAppStore
        .getState()
        .sessionPhaseRuns[SESSION_ID]?.find((agent) => agent.id === 'agent-elsewhere');

      expect(row).toMatchObject({ status: 'running', runId: 'run-elsewhere' });
    });

    it('settles the row when the run ended and its window never wrote the end', async () => {
      await seedAgent({ id: 'agent-elsewhere', runId: 'run-elsewhere', status: 'running' });
      await takeStoredRowInThisWindow();
      startWatch();

      await tick();

      expect(await dbStatusOf('agent-elsewhere')).toBe('stopped');
      expect(storeStatusOf('agent-elsewhere')).toBe('stopped');
    });

    it('never stops a run that is alive in the other window', async () => {
      await seedAgent({ id: 'agent-elsewhere', runId: 'run-elsewhere', status: 'running' });
      liveRunIds = ['run-elsewhere'];
      await takeStoredRowInThisWindow();
      startWatch();

      await tick();
      await tick();

      expect(await dbStatusOf('agent-elsewhere')).toBe('running');
      expect(storeStatusOf('agent-elsewhere')).toBe('running');
      expect(storySpies.cancelTurn).not.toHaveBeenCalled();
    });

    it('checks a running row without a run id against the stored row', async () => {
      await seedAgent({ id: 'agent-bare', runId: 'run-bare', status: 'running' });
      const stored = await loadAgents();
      const bare = stored.map(withoutRunId);
      useAppStore.setState({ sessionPhaseRuns: { [SESSION_ID]: bare } });
      await storySqlite().execute("UPDATE agents SET status = 'completed' WHERE id = 'agent-bare'");
      startWatch();

      await tick();

      expect(storeStatusOf('agent-bare')).toBe('completed');
    });

    it('leaves a running row without a run id alone while the stored run is live', async () => {
      await seedAgent({ id: 'agent-bare', runId: 'run-bare', status: 'running' });
      liveRunIds = ['run-bare'];
      const stored = await loadAgents();
      useAppStore.setState({
        sessionPhaseRuns: { [SESSION_ID]: stored.map(withoutRunId) },
      });
      startWatch();

      await tick();

      expect(await dbStatusOf('agent-bare')).toBe('running');
      expect(storeStatusOf('agent-bare')).toBe('running');
    });
  });

  describe('a turn that is still writing its result', () => {
    const seedOldAdmission = async (): Promise<void> => {
      const old = Date.now() - OLD_ADMISSION_MS;
      await storySqlite().execute(
        `INSERT INTO turn_admissions
           (id, agent_id, run_id, owner_launch, claimed_at, created_at, updated_at)
         VALUES ('adm-writing', 'agent-writing', 'run-writing', 'launch-story', ?, ?, ?)`,
        [old, old, old],
      );
    };

    it('keeps the row running while the send is open, then completes', async () => {
      await seedAgent({ id: 'agent-writing', runId: 'run-writing', status: 'running' });
      await seedOldAdmission();
      await loadAgents();
      markTurnActive({ agentId: WRITING });
      startWatch();

      await tick();
      expect(await dbStatusOf('agent-writing')).toBe('running');
      expect(storeStatusOf('agent-writing')).toBe('running');

      await storySqlite().execute(
        "UPDATE agents SET status = 'completed' WHERE id = 'agent-writing'",
      );
      markTurnSettled({ agentId: WRITING });
      await loadAgents();
      await tick();
      expect(await dbStatusOf('agent-writing')).toBe('completed');
    });

    it('keeps the row of a phase agent resolved inside the turn', async () => {
      await seedAgent({ id: 'agent-writing', runId: 'run-writing', status: 'running' });
      await seedAgent({ id: 'agent-phase', runId: 'run-phase', status: 'running' });
      await loadAgents();
      markTurnActive({ agentId: WRITING });
      bindTurnAgent({ agentId: WRITING, boundAgentId: brandId<AgentId>({ value: 'agent-phase' }) });
      startWatch();

      await tick();

      expect(await dbStatusOf('agent-phase')).toBe('running');
    });

    it('keeps the row while a reattached turn writes its tail', async () => {
      await seedAgent({ id: 'agent-writing', runId: 'run-writing', status: 'running' });
      await seedOldAdmission();
      await loadAgents();
      const tail: { release: () => void } = { release: () => undefined };
      const held = new Promise<undefined>((done) => {
        tail.release = () => done(undefined);
      });
      storySpies.invokeAgentUpdateStatus.mockImplementationOnce(async () => held);
      const reattached = reattachLiveTurn({
        set: (update) => useAppStore.setState(update),
        get: useAppStore.getState,
        runId: brandId<ProviderRunId>({ value: 'run-writing' }),
        cursor: { seq: 1, index: 0, owner: OWNER },
      });
      await vi.advanceTimersByTimeAsync(0);
      startWatch();

      await tick();
      expect(await dbStatusOf('agent-writing')).toBe('running');

      tail.release();
      await reattached;
      await storySqlite().execute(
        "UPDATE agents SET status = 'completed' WHERE id = 'agent-writing'",
      );
      await loadAgents();
      await tick();
      expect(await dbStatusOf('agent-writing')).toBe('completed');
    });

    it('keeps a long turn whose run was missing once before it spawned', async () => {
      await seedAgent({ id: 'agent-writing', runId: 'run-writing', status: 'running' });
      await seedOldAdmission();
      await loadAgents();
      markTurnActive({ agentId: WRITING });
      startWatch();
      await tick();

      liveRunIds = ['run-writing'];
      await vi.advanceTimersByTimeAsync(SETTLE_CEILING_MS * 2);
      liveRunIds = [];
      await tick();

      expect(await dbStatusOf('agent-writing')).toBe('running');
    });

    it('stops a real ghost once its turn has settled', async () => {
      await seedAgent({ id: 'agent-writing', runId: 'run-writing', status: 'running' });
      await seedOldAdmission();
      await loadAgents();
      markTurnActive({ agentId: WRITING });
      markTurnSettled({ agentId: WRITING });
      startWatch();

      await tick();

      expect(await dbStatusOf('agent-writing')).toBe('stopped');
    });

    it('stops the row after five minutes when the turn never settles', async () => {
      await seedAgent({ id: 'agent-writing', runId: 'run-writing', status: 'running' });
      await seedOldAdmission();
      await loadAgents();
      markTurnActive({ agentId: WRITING });
      startWatch();

      await tick();
      expect(await dbStatusOf('agent-writing')).toBe('running');

      await vi.advanceTimersByTimeAsync(SETTLE_CEILING_MS);
      expect(await dbStatusOf('agent-writing')).toBe('stopped');
    });
  });
});
