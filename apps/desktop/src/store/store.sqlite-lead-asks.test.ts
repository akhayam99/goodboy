import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getAutoTree,
  insertProject,
  insertSessionMount,
  insertWorkspace,
  listAutoDelegations,
  listTurnEventEntriesForAgent,
  setWorkspaceValue,
  type AutoDelegation,
  type Database,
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
import { currentTreeStopPort } from '../features/auto/treeStopPort';
import { askBatchOf } from '../features/permissions/askBatchOf';
import { openPermissionAsksOf } from '../features/permissions/openPermissionAsksOf';
import type { SendTurnResult } from './slices/turn/types';
import {
  buildStoryProject,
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

const WAIT = { timeout: 15_000, interval: 10 };
const HOOK_TIMEOUT_MS = WAIT.timeout + 5_000;
const LEDGER_ROOT = '/work/harborline/ledger-core';
const INSTALL = 'pnpm install --frozen-lockfile';
const MIGRATE = 'pnpm db:migrate';
const LIMIT_REACHED = 'Claude AI usage limit reached';
const workspace = buildStoryWorkspace({
  id: nextWorkspaceId(),
  name: 'Harborline',
  slug: 'harborline',
});

type Spawn = Readonly<{
  runId: ProviderRunId;
  agentId?: AgentId;
  provider?: string;
  workingDir?: string;
  deliveryId?: string;
  prompt?: string;
  confinedRole?: string;
  onceAllows?: ReadonlyArray<string>;
}>;

type Run = Readonly<{
  spawn: Spawn;
  end: (events: ReadonlyArray<TurnEvent>) => void;
}>;

const runs: Array<Run> = [];
const live = new Set<ProviderRunId>();
const crashes = new Map<ProviderRunId, string>();
const deliveries = new Map<string, ProviderRunId>();
const stops: Array<() => void> = [];
let useAppStore: StoryStore;
let startAutoRuntime: typeof import('./runtime/auto/startAutoRuntime').startAutoRuntime;

const heldRun = (spawn: Spawn): AsyncIterable<TurnEvent> => {
  if (spawn.deliveryId !== undefined) {
    deliveries.set(spawn.deliveryId, spawn.runId);
  }
  live.add(spawn.runId);
  const held = new Promise<ReadonlyArray<TurnEvent>>((resolve) => {
    runs.push({ spawn, end: resolve });
  });
  return (async function* stream(): AsyncIterable<TurnEvent> {
    const events = await held;
    live.delete(spawn.runId);
    yield* events;
    const crash = crashes.get(spawn.runId);
    if (crash !== undefined) {
      throw new Error(crash);
    }
  })();
};

beforeAll(async () => {
  useAppStore = await importStore();
  ({ startAutoRuntime } = await import('./runtime/auto/startAutoRuntime'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  runs.length = 0;
  live.clear();
  crashes.clear();
  deliveries.clear();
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
  const routing = await import('../features/providers/routing');
  vi.mocked(routing.resolveProviderForTurn).mockResolvedValue({
    selectedProvider: 'anthropic',
    selectedModel: 'claude-sonnet-5-5',
    reason: 'preferred',
    fallbackUsed: false,
  });
  storySpies.scratchDirPrepare.mockResolvedValue('/tmp/goodboy-root/scratch/harborline');
  stubStoryInvoke({ workspaces_with_unread: [] });
  const turn = await import('../features/chat/turn');
  vi.mocked(turn.lookupDeliveryRun).mockImplementation(async ({ deliveryId }) => {
    const runId = deliveries.get(deliveryId);
    return runId === undefined ? null : { runId, isLive: live.has(runId) };
  });
  storySpies.listLiveRunIds.mockImplementation(async () => new Set(live));
  storySpies.runTurn.mockImplementation((spawn: Spawn) => heldRun(spawn));
});

afterEach(async () => {
  for (const stop of stops.splice(0)) {
    stop();
  }
  await vi.waitFor(() => {
    for (const run of runs) {
      run.end([]);
    }
    expect(live.size).toBe(0);
  }, WAIT);
}, HOOK_TIMEOUT_MS);

type World = Readonly<{
  db: Database;
  sessionId: SessionId;
  leadId: AgentId;
}>;

type BootParams = {
  readonly kind: 'repo' | 'folder';
};

const bootLead = async ({ kind }: BootParams): Promise<World> => {
  const db = storySqlite();
  await setWorkspaceValue({ db, workspaceId: workspace.id, key: 'auto.level', value: '4' });
  const { session } = await useAppStore.getState().createSession({
    workspaceId: workspace.id,
    goal: 'Ship the ledger export',
    firstAgentKind: 'generic',
  });
  const [agent] = useAppStore.getState().sessionPhaseRuns[session.id] ?? [];
  if (agent === undefined) {
    throw new Error('createSession left no agent');
  }
  await db.execute("UPDATE agents SET kind = 'auto' WHERE id = ?", [agent.id]);
  const project = buildStoryProject({
    id: brandId<ProjectId>({ value: 'project-ledger-core' }),
    workspaceId: workspace.id,
    name: 'ledger-core',
    kind,
    rootPath: LEDGER_ROOT,
  });
  await insertProject({ db, project });
  if (kind === 'repo') {
    await insertSessionMount({
      db,
      mount: {
        id: brandId<MountId>({ value: 'mount-ledger-core' }),
        sessionId: session.id,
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
  }
  useAppStore.setState((state) => ({
    projects: [project],
    sessionPhaseRuns: { ...state.sessionPhaseRuns, [session.id]: [{ ...agent, kind: 'auto' }] },
  }));
  await useAppStore.getState().loadSessionMounts({ sessionId: session.id });
  stops.push(await startAutoRuntime({ isEnabled: true, tickMs: 50 }));
  return { db, sessionId: session.id, leadId: agent.id };
};

type RunParams = {
  readonly index: number;
};

const runAt = async ({ index }: RunParams): Promise<Run> => {
  await vi.waitFor(() => expect(runs.length).toBeGreaterThan(index), WAIT);
  const run = runs[index];
  if (run === undefined) {
    throw new Error(`no run ${index}`);
  }
  return run;
};

type SaysParams = {
  readonly run: Run;
  readonly text: string;
  readonly commands?: ReadonlyArray<string>;
  readonly crash?: string;
};

const says = ({ run, text, commands = [], crash }: SaysParams): void => {
  const { runId } = run.spawn;
  if (crash !== undefined) {
    crashes.set(runId, crash);
  }
  run.end([
    { kind: 'assistant_text', runId, delta: text, at: TEST_NOW },
    ...commands.map((command, index): TurnEvent => ({
      kind: 'permission_request',
      runId,
      toolUseId: `toolu-${runId}-${index}`,
      toolName: 'Bash',
      input: { command },
      at: TEST_NOW,
    })),
  ]);
};

const DELEGATE = {
  action: 'delegate',
  children: [
    { role: 'implementer', task: 'add the late fees column', reason: 'a code change', mount: 1 },
  ],
};

const blockText = (block: unknown): string => `<<auto>>${JSON.stringify(block)}<</auto>>`;

type WorldParams = {
  readonly world: World;
};

const delegationsOf = async ({ world }: WorldParams): Promise<ReadonlyArray<AutoDelegation>> => {
  const [tree] = await world.db.select<{ id: string }>('SELECT id FROM auto_trees');
  return tree === undefined
    ? []
    : listAutoDelegations({ db: world.db, treeId: brandId<AutoTreeId>({ value: tree.id }) });
};

const phaseOf = async ({ world }: WorldParams): Promise<string | undefined> => {
  const [tree] = await world.db.select<{ id: string }>('SELECT id FROM auto_trees');
  return tree === undefined
    ? undefined
    : (await getAutoTree({ db: world.db, treeId: brandId<AutoTreeId>({ value: tree.id }) }))?.phase;
};

type ChildParams = {
  readonly childId: AgentId;
};

const openAsksOf = ({ childId }: ChildParams) =>
  openPermissionAsksOf({
    events: useAppStore.getState().transcripts[childId] ?? [],
    turnState: useAppStore.getState().agentTurnState[childId],
  });

const leadLooksAgain = async ({ world }: WorldParams): Promise<void> => {
  const leases = new Set<number>();
  await vi.waitFor(async () => {
    const [tree] = await world.db.select<{ lease: number }>(
      'SELECT owner_lease_expires_at AS lease FROM auto_trees',
    );
    leases.add(tree?.lease ?? 0);
    expect(leases.size).toBeGreaterThan(4);
  }, WAIT);
};

type AskingParams = {
  readonly commands: ReadonlyArray<string>;
  readonly status?: 'returned' | 'done';
  readonly kind?: 'repo' | 'folder';
};

type Asking = Readonly<{ world: World; childId: AgentId }>;

type Started = Asking & Readonly<{ child: Run }>;

const startedChild = async ({ kind }: BootParams = { kind: 'repo' }): Promise<Started> => {
  const world = await bootLead({ kind });
  void useAppStore.getState().sendTurn({
    sessionId: world.sessionId,
    agentId: world.leadId,
    content: 'Add the late fees column',
    origin: 'operator',
  });
  says({ run: await runAt({ index: 0 }), text: `On it.\n\n${blockText(DELEGATE)}` });
  const child = await runAt({ index: 1 });
  const childId = (await delegationsOf({ world }))[0]?.childAgentId;
  if (childId === undefined) {
    throw new Error('the Lead started no agent');
  }
  return { world, childId, child };
};

const askingChild = async ({
  commands,
  status = 'returned',
  kind = 'repo',
}: AskingParams): Promise<Asking> => {
  const { world, childId, child } = await startedChild({ kind });
  says({
    run: child,
    text:
      status === 'done'
        ? `Added it, the check could not run.\n<<step-done id="${childId}">>`
        : `Could not install.\n<<step-done id="${childId}" status="returned" needs="shell">>\nI need to run ${INSTALL}.`,
    commands,
  });
  await vi.waitFor(() => expect(openAsksOf({ childId })).toHaveLength(commands.length), WAIT);
  await vi.waitFor(async () => {
    const [delegation] = await delegationsOf({ world });
    expect(delegation?.state).toBe('settled');
  }, WAIT);
  return { world, childId };
};

type AnswerParams = Asking & {
  readonly command: string;
};

const askOf = ({ world, childId, command }: AnswerParams) => {
  const ask = openAsksOf({ childId }).find(
    (candidate) => Reflect.get(Object(candidate.input), 'command') === command,
  );
  if (ask === undefined) {
    throw new Error(`no open request for ${command}`);
  }
  return {
    sessionId: world.sessionId,
    agentId: childId,
    toolUseId: ask.toolUseId,
    toolName: ask.toolName,
    input: ask.input,
    runId: ask.runId,
  };
};

const allow = (params: AnswerParams): Promise<void> =>
  useAppStore.getState().allowAndContinue(askOf(params));

type SaidParams = {
  readonly world: World;
  readonly text: string;
};

const tellLead = ({ world, text }: SaidParams): Promise<SendTurnResult> =>
  useAppStore.getState().sendTurn({
    sessionId: world.sessionId,
    agentId: world.leadId,
    content: text,
    origin: 'operator',
  });

describe('a permission request of an agent the Lead started', () => {
  it.each(['returned', 'done'] as const)(
    'holds the Lead until the answer, then the %s agent goes on with what was allowed',
    async (status) => {
      const asking = await askingChild({ commands: [INSTALL], status });
      await leadLooksAgain(asking);

      expect(runs).toHaveLength(2);
      expect(await phaseOf(asking)).toBe('waiting');
      expect(openAsksOf(asking)).toHaveLength(1);

      await allow({ ...asking, command: INSTALL });
      const again = await runAt({ index: 2 });

      expect(again.spawn.agentId).toBe(asking.childId);
      expect(again.spawn.onceAllows).toEqual([`Bash(${INSTALL})`]);
      expect(openAsksOf(asking)).toHaveLength(0);

      says({ run: again, text: `Installed, all green.\n<<step-done id="${asking.childId}">>` });
      await vi.waitFor(async () => expect(await phaseOf(asking)).not.toBe('waiting'), WAIT);
      expect(runs.filter((run) => run.spawn.agentId === asking.childId)).toHaveLength(2);
    },
    40_000,
  );

  it('keeps every request of one turn open, and sends both answers together', async () => {
    const asking = await askingChild({ commands: [INSTALL, MIGRATE] });

    await allow({ ...asking, command: INSTALL });
    await leadLooksAgain(asking);

    expect(runs).toHaveLength(2);
    expect(openAsksOf(asking)).toHaveLength(1);

    await allow({ ...asking, command: MIGRATE });
    const again = await runAt({ index: 2 });

    expect(again.spawn.agentId).toBe(asking.childId);
    expect([...(again.spawn.onceAllows ?? [])].sort()).toEqual([
      `Bash(${MIGRATE})`,
      `Bash(${INSTALL})`,
    ]);
  }, 40_000);

  it('takes a No to the agent with its reason, and allows nothing', async () => {
    const asking = await askingChild({ commands: [INSTALL] });

    await useAppStore.getState().denyWithReason({
      ...askOf({ ...asking, command: INSTALL }),
      reason: 'Use the Northwind mirror',
    });
    const again = await runAt({ index: 2 });

    expect(again.spawn.agentId).toBe(asking.childId);
    expect(again.spawn.prompt).toContain('Use the Northwind mirror');
    expect(again.spawn.onceAllows ?? []).toEqual([]);
  }, 40_000);

  it('stays open while the Lead answers a message, and the Lead cannot hand the work on', async () => {
    const asking = await askingChild({ commands: [INSTALL] });
    const [asked] = await delegationsOf(asking);
    void tellLead({ world: asking.world, text: 'How is it going?' });
    const lead = await runAt({ index: 2 });

    expect(lead.spawn.agentId).toBe(asking.world.leadId);
    expect(lead.spawn.prompt).toContain(INSTALL);

    says({
      run: lead,
      text: `Starting another one.\n\n${blockText({
        action: 'delegate',
        children: [{ ...DELEGATE.children[0], replaces: asked?.id }],
      })}`,
    });
    const told = await runAt({ index: 3 });
    says({ run: told, text: 'It waits for your answer.' });
    await vi.waitFor(async () => expect(await phaseOf(asking)).toBe('waiting'), WAIT);
    await leadLooksAgain(asking);

    expect(runs).toHaveLength(4);
    expect(await delegationsOf(asking)).toHaveLength(1);
    expect(openAsksOf(asking)).toHaveLength(1);

    await allow({ ...asking, command: INSTALL });
    expect((await runAt({ index: 4 })).spawn.agentId).toBe(asking.childId);
  }, 40_000);

  it('gives the answer to the agent that asked when a retry of it waits for a yes', async () => {
    const asking = await askingChild({ commands: [INSTALL] });
    const [asked] = await delegationsOf(asking);
    const columns = (
      await asking.world.db.select<{ name: string }>('PRAGMA table_info(auto_delegations)')
    ).map((column) => column.name);
    const replaced: Readonly<Record<string, string>> = {
      id: "'delegation-retry'",
      batch_id: "'batch-retry'",
      request_id: "'request-retry'",
      first_attempt_id: "'attempt-retry'",
      state: "'awaiting_confirm'",
      retry_of: 'id',
      outcome: 'NULL',
      reason: 'NULL',
      result_json: 'NULL',
      settled_at: 'NULL',
      created_at: 'created_at + 1',
    };
    await asking.world.db.execute(
      `INSERT INTO auto_delegations (${columns.join(', ')})
        SELECT ${columns.map((name) => replaced[name] ?? name).join(', ')}
        FROM auto_delegations WHERE id = ?`,
      [asked?.id],
    );

    await allow({ ...asking, command: INSTALL });
    const again = await runAt({ index: 2 });

    expect(again.spawn.agentId).toBe(asking.childId);
    expect(again.spawn.onceAllows).toEqual([`Bash(${INSTALL})`]);
    expect(await delegationsOf(asking)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'delegation-retry', state: 'settled', reason: 'declined' }),
      ]),
    );
  }, 40_000);

  it('closes with the run on Stop, and starts nothing', async () => {
    const asking = await askingChild({ commands: [INSTALL] });
    const [asked] = await delegationsOf(asking);

    expect(await currentTreeStopPort()?.({ treeId: String(asked?.treeId) })).toBe('stopped');

    expect(await phaseOf(asking)).toBe('stopped');
    await vi.waitFor(() => expect(openAsksOf(asking)).toHaveLength(0), WAIT);
    expect(runs).toHaveLength(2);
  }, 40_000);

  it('still holds the Lead after a restart, and the answer still reaches the agent', async () => {
    const asking = await askingChild({ commands: [INSTALL] });
    const events = useAppStore.getState().transcripts[asking.childId] ?? [];
    for (const stop of stops.splice(0)) {
      stop();
    }
    await asking.world.db.execute('UPDATE auto_trees SET owner_lease_expires_at = 0');
    useAppStore.setState({ transcripts: {} });
    stops.push(await startAutoRuntime({ isEnabled: true, tickMs: 50 }));
    await leadLooksAgain(asking);

    expect(runs).toHaveLength(2);
    expect(await phaseOf(asking)).toBe('waiting');
    expect(
      await listTurnEventEntriesForAgent({ db: asking.world.db, agentId: asking.childId }),
    ).toHaveLength(events.length);

    useAppStore.setState({ transcripts: { [asking.childId]: events } });
    await allow({ ...asking, command: INSTALL });
    expect((await runAt({ index: 2 })).spawn.onceAllows).toEqual([`Bash(${INSTALL})`]);
  }, 40_000);
});

const connectCodex = async (): Promise<void> => {
  useAppStore.setState({
    providers: [
      ...connectedAnthropicState().providers,
      {
        id: 'codex',
        binary: 'codex',
        capabilities: { models: [] },
        connection: 'connected',
        version: '1.0.0',
        identity: 'test',
        label: 'Codex',
        error: null,
        docsUrl: '',
      },
    ],
    authResults: {
      anthropic: { state: 'connected', identity: 'test' },
      codex: { state: 'connected', identity: 'test' },
    },
  });
  const routing = await import('../features/providers/routing');
  vi.mocked(routing.resolveProviderForTurn).mockImplementation(async ({ turnOverride }) => ({
    selectedProvider: turnOverride?.providerId ?? 'anthropic',
    selectedModel: turnOverride?.model ?? 'claude-sonnet-5-5',
    reason: 'preferred',
    fallbackUsed: false,
  }));
};

describe('a permission request of an agent whose run did not end well', () => {
  const stuckAsksOf = ({ childId }: ChildParams) =>
    askBatchOf({ events: useAppStore.getState().transcripts[childId] ?? [] }).open;

  it('goes on with the next provider when the first one is at its limit', async () => {
    await connectCodex();
    const asking = await startedChild();
    says({
      run: asking.child,
      text: 'Could not install.',
      commands: [INSTALL],
      crash: LIMIT_REACHED,
    });
    const next = await runAt({ index: 2 });

    expect(next.spawn.agentId).toBe(asking.childId);
    expect(next.spawn.provider).toBe('codex');
    expect(stuckAsksOf(asking)).toHaveLength(0);
    expect(openAsksOf(asking)).toHaveLength(0);
    expect(await phaseOf(asking)).toBe('waiting');

    says({ run: next, text: `Installed.\n<<step-done id="${asking.childId}">>` });
    await vi.waitFor(async () => expect(await phaseOf(asking)).not.toBe('waiting'), WAIT);
  }, 40_000);

  it('gives the failure to the Lead when the process crashed', async () => {
    const asking = await startedChild();
    says({
      run: asking.child,
      text: 'Could not install.',
      commands: [INSTALL],
      crash: 'claude exited with code 1',
    });
    const lead = await runAt({ index: 2 });

    expect(lead.spawn.agentId).toBe(asking.world.leadId);
    expect(stuckAsksOf(asking)).toHaveLength(0);
    expect(openAsksOf(asking)).toHaveLength(0);
  }, 40_000);

  it('does not hold the Lead for a request of a run that was tried again', async () => {
    const asking = await startedChild();
    says({
      run: asking.child,
      text: 'Could not install.',
      commands: [INSTALL],
      crash: 'connect ECONNREFUSED',
    });
    const again = await runAt({ index: 2 });
    expect(again.spawn.agentId).toBe(asking.childId);

    says({ run: again, text: `Done without it.\n<<step-done id="${asking.childId}">>` });
    await vi.waitFor(async () => expect(await phaseOf(asking)).not.toBe('waiting'), WAIT);

    expect(openAsksOf(asking)).toHaveLength(0);
  }, 40_000);

  it('does not hold the Lead once the person stopped the agent that asked', async () => {
    const asking = await askingChild({ commands: [INSTALL] });

    await useAppStore.getState().cancelTurnConfirmed({
      sessionId: asking.world.sessionId,
      agentId: asking.childId,
      reason: 'user',
    });
    const lead = await runAt({ index: 2 });

    expect(lead.spawn.agentId).toBe(asking.world.leadId);
    expect(openAsksOf(asking)).toHaveLength(0);
  }, 40_000);
});

describe('a permission request of an agent that works in a folder', () => {
  const holders = new Map<string, string>();

  const keepOneWriter = (): void => {
    holders.clear();
    storySpies.acquireWriteSet.mockImplementation(async ({ paths, holder }) => {
      const blockedPath = paths.find((path) => (holders.get(path) ?? holder) !== holder);
      if (blockedPath !== undefined) {
        const blockedBy = holders.get(blockedPath) ?? null;
        return { isGranted: false, entries: [], blockedPath, blockedBy };
      }
      for (const path of paths) {
        holders.set(path, holder);
      }
      return {
        isGranted: true,
        entries: paths.map((path) => ({ path, token: `token:${holder}` })),
        blockedPath: null,
        blockedBy: null,
      };
    });
    storySpies.releaseWriteSet.mockImplementation(async ({ entries, holder }) => {
      const released = entries
        .map(({ path }) => path)
        .filter((path) => holders.get(path) === holder);
      for (const path of released) {
        holders.delete(path);
      }
      return released;
    });
  };

  it('leaves the folder to the next writer, and after a restart both answers wait their turn', async () => {
    keepOneWriter();
    const asking = await askingChild({ commands: [INSTALL, MIGRATE], kind: 'folder' });
    expect(await phaseOf(asking)).toBe('waiting');
    await vi.waitFor(() => expect(holders.size).toBe(0), WAIT);

    const { session } = await useAppStore.getState().createSession({
      workspaceId: workspace.id,
      goal: 'Fix the readme',
      firstAgentKind: 'generic',
    });
    const [writer] = useAppStore.getState().sessionPhaseRuns[session.id] ?? [];
    if (writer === undefined) {
      throw new Error('createSession left no agent');
    }
    const writing = useAppStore.getState().sendTurn({
      sessionId: session.id,
      agentId: writer.id,
      content: 'Fix the readme',
      origin: 'operator',
    });
    const other = await runAt({ index: 2 });
    expect(other.spawn.agentId).toBe(writer.id);
    expect(holders.get(LEDGER_ROOT)).toBe(writer.id);

    for (const stop of stops.splice(0)) {
      stop();
    }
    await asking.world.db.execute('UPDATE auto_trees SET owner_lease_expires_at = 0');
    stops.push(await startAutoRuntime({ isEnabled: true, tickMs: 50 }));
    await allow({ ...asking, command: INSTALL });
    await allow({ ...asking, command: MIGRATE });
    await vi.waitFor(
      () =>
        expect(useAppStore.getState().agentWriterWait[asking.childId]).toMatchObject({
          blockedPath: LEDGER_ROOT,
          blockedBy: writer.id,
        }),
      WAIT,
    );
    expect(runs).toHaveLength(3);

    says({ run: other, text: 'Fixed.' });
    await writing;
    const again = await runAt({ index: 3 });

    expect(again.spawn.agentId).toBe(asking.childId);
    expect(again.spawn.workingDir).toBe(LEDGER_ROOT);
    expect([...(again.spawn.onceAllows ?? [])].sort()).toEqual([
      `Bash(${MIGRATE})`,
      `Bash(${INSTALL})`,
    ]);
    expect(holders.get(LEDGER_ROOT)).toBe(asking.childId);

    says({ run: again, text: `All green.\n<<step-done id="${asking.childId}">>` });
    await vi.waitFor(async () => expect(await phaseOf(asking)).not.toBe('waiting'), WAIT);
    expect(holders.size).toBe(0);
  }, 40_000);
});
