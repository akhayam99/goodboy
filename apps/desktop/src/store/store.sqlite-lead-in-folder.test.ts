import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  insertProject,
  insertWorkspace,
  listAutoDelegations,
  listAutoOutbox,
  type Database,
} from '@goodboy/db';
import { nextWorkspaceId, TEST_NOW } from '@goodboy/types/testing';
import {
  brandId,
  type AutoTreeId,
  type Project,
  type ProjectId,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
} from '@goodboy/types';
import { folderPlaceIdOf, storedDeliveryOf } from '@goodboy/core/auto';
import { summarizerQueues } from './slices/turn/turnHelpers';
import type { AutoRuntime } from './runtime/auto/createAutoRuntime';
import { aFolderChange, aFolderTurn } from './runtime/auto/testing/folderTurns';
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

const workspace = buildStoryWorkspace({
  id: nextWorkspaceId(),
  name: 'Harborline',
  slug: 'harborline',
});
const SCRATCH = '/tmp/goodboy-root/scratch/harborline';
const GOAL = 'Add a booking form to the site';
const SITE = '/work/harborline-site';
const NOTES = '/work/acme-notes';

const site = buildStoryProject({
  id: brandId<ProjectId>({ value: 'project-harborline' }),
  workspaceId: workspace.id,
  name: 'harborline',
  kind: 'folder',
  rootPath: SITE,
});
const notes = buildStoryProject({
  id: brandId<ProjectId>({ value: 'project-acme-notes' }),
  workspaceId: workspace.id,
  name: 'acme-notes',
  kind: 'folder',
  rootPath: NOTES,
});

let useAppStore: StoryStore;
let makeAutoRuntime: typeof import('./runtime/auto/makeAutoRuntime').makeAutoRuntime;
let startAutoTree: typeof import('./runtime/auto/startAutoTrees').startAutoTree;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ makeAutoRuntime } = await import('./runtime/auto/makeAutoRuntime'));
  ({ startAutoTree } = await import('./runtime/auto/startAutoTrees'));
}, STORE_IMPORT_TIMEOUT_MS);

type SpawnSeen = {
  readonly runId: ProviderRunId;
  readonly deliveryId?: string;
};

type Turns = {
  readonly deliveries: Map<string, string>;
  readonly live: Set<string>;
  readonly releases: Map<string, () => void>;
  readonly finished: Set<string>;
  readonly texts: Map<string, string>;
  readonly started: Array<string>;
};

const turns: Turns = {
  deliveries: new Map(),
  live: new Set(),
  releases: new Map(),
  finished: new Set(),
  texts: new Map(),
  started: [],
};

const heldTurn = (spawn: SpawnSeen): AsyncIterable<TurnEvent> => {
  if (spawn.deliveryId !== undefined) {
    turns.deliveries.set(spawn.deliveryId, spawn.runId);
  }
  turns.started.push(spawn.runId);
  return (async function* stream(): AsyncIterable<TurnEvent> {
    turns.live.add(spawn.runId);
    await new Promise<void>((resolve) => {
      if (turns.finished.has(spawn.runId)) {
        resolve();
        return;
      }
      turns.releases.set(spawn.runId, resolve);
    });
    turns.live.delete(spawn.runId);
    yield {
      kind: 'assistant_text',
      runId: spawn.runId,
      delta: turns.texts.get(spawn.runId) ?? 'Done.',
      at: TEST_NOW,
    };
  })();
};

const finishRun = (runId: string): void => {
  const release = turns.releases.get(runId);
  if (release === undefined) {
    turns.finished.add(runId);
    return;
  }
  release();
};

type Booted = Readonly<{
  db: Database;
  sessionId: SessionId;
  runtime: AutoRuntime;
  treeId: AutoTreeId;
}>;

let current: Booted | null = null;

type BootParams = {
  readonly projects: ReadonlyArray<Project>;
};

const boot = async ({ projects }: BootParams): Promise<Booted> => {
  const db = storySqlite();
  const { session } = await useAppStore.getState().createSession({
    workspaceId: workspace.id,
    goal: GOAL,
    firstAgentKind: 'generic',
  });
  const [agent] = useAppStore.getState().sessionPhaseRuns[session.id] ?? [];
  if (agent === undefined) {
    throw new Error('createSession left no agent');
  }
  await vi.waitFor(
    () =>
      expect(['running', 'starting']).not.toContain(
        useAppStore.getState().agentTurnState[agent.id]?.kind,
      ),
    AUTO_WAIT,
  );
  await db.execute("UPDATE agents SET kind = 'auto' WHERE id = ?", [agent.id]);
  const { invokeAgentList } = await import('../features/workflows/workflows');
  const refreshed = await invokeAgentList(session.id);
  for (const project of projects) {
    await insertProject({ db, project });
  }
  useAppStore.setState((state) => ({
    projects: [...projects],
    sessionPhaseRuns: { ...state.sessionPhaseRuns, [session.id]: refreshed },
    agentKindOverride: { ...state.agentKindOverride, [agent.id]: 'auto' },
  }));
  const runtime = makeAutoRuntime({
    db,
    getState: useAppStore.getState,
    sleep: () => new Promise<void>((resolve) => setImmediate(resolve)),
    watchPolls: 3,
  });
  const started = await startAutoTree({
    ctx: runtime.ctx,
    agent: {
      agentId: agent.id,
      sessionId: session.id,
      workspaceId: String(workspace.id),
    },
    sessionCapUsd: () => 20,
    workspaceLimitUsd: async () => null,
  });
  current = { db, sessionId: session.id, runtime, treeId: started.tree.id };
  return current;
};

const AUTO_WAIT = { timeout: 5_000 };

const block = (value: unknown): string => `<<auto>>${JSON.stringify(value)}<</auto>>`;

type LeadSaysParams = {
  readonly booted: Booted;
  readonly turn: number;
  readonly mount?: string;
};

const leadDelegates = async ({ booted, turn, mount }: LeadSaysParams): Promise<void> => {
  await vi.waitFor(() => expect(turns.started.length).toBeGreaterThan(turn), AUTO_WAIT);
  const runId = turns.started[turn];
  if (runId === undefined) {
    throw new Error('no Auto turn');
  }
  turns.texts.set(
    runId,
    block({
      action: 'delegate',
      requestId: `r${turn}`,
      children: [
        {
          role: 'implementer',
          task: 'Add the booking form',
          reason: 'a code change',
          ...(mount === undefined ? {} : { mount }),
        },
      ],
    }),
  );
  finishRun(runId);
};

const delegationsOf = (booted: Booted) =>
  listAutoDelegations({ db: booted.db, treeId: booted.treeId });

type SpawnArgs = SpawnSeen & {
  readonly workingDir: string;
  readonly writableRoots?: ReadonlyArray<string>;
  readonly writeSetLease?: Readonly<{ entries: ReadonlyArray<Readonly<{ path: string }>> }>;
};

const spawnOf = (runId: string | undefined): SpawnArgs => {
  const spawn = storySpies.runTurn.mock.calls
    .map((call) => call[0])
    .find((args) => args?.runId === runId);
  if (spawn === undefined) {
    throw new Error('no spawn');
  }
  return spawn;
};

const refusalTexts = async (booted: Booted) =>
  (await listAutoOutbox({ db: booted.db, treeId: booted.treeId }))
    .filter((row) => row.kind === 'refusal')
    .map((row) => storedDeliveryOf({ value: row.payload })?.text ?? '');

beforeEach(async () => {
  current = null;
  turns.deliveries.clear();
  turns.live.clear();
  turns.releases.clear();
  turns.finished.clear();
  turns.texts.clear();
  turns.started.length = 0;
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
  const routingMod = await import('../features/providers/routing');
  vi.mocked(routingMod.resolveProviderForTurn).mockResolvedValue({
    selectedProvider: 'anthropic',
    selectedModel: 'claude-sonnet-4-5',
    reason: 'preferred',
    fallbackUsed: false,
  });
  storySpies.scratchDirPrepare.mockResolvedValue(SCRATCH);
  stubStoryInvoke({
    workspaces_with_unread: [],
    gh_run: { stdout: '', stderr: 'no git remotes found', exitCode: 1 },
  });
  storySpies.cancelTurn.mockImplementation(async (runId: unknown) => {
    finishRun(String(runId));
  });
  const turnMod = await import('../features/chat/turn');
  vi.mocked(turnMod.lookupDeliveryRun).mockImplementation(async ({ deliveryId }) => {
    const runId = turns.deliveries.get(deliveryId);
    return runId === undefined ? null : { runId, isLive: turns.live.has(runId) };
  });
  storySpies.listLiveRunIds.mockImplementation(async () => new Set(turns.live));
  storySpies.runTurn.mockImplementation((spawn: SpawnSeen) => heldTurn(spawn));
});

afterEach(async () => {
  if (current !== null) {
    await current.runtime.stop(current.treeId);
  }
  for (let pass = 0; pass < 20 && turns.live.size > 0; pass += 1) {
    for (const runId of [...turns.live]) {
      finishRun(runId);
    }
    await current?.runtime.settled();
  }
  for (const runId of [...turns.releases.keys()]) {
    finishRun(runId);
  }
  await current?.runtime.settled();
  await vi.waitFor(() => expect(turns.live.size).toBe(0), AUTO_WAIT);
  await vi.waitFor(() => {
    const agents = Object.values(useAppStore.getState().sessionPhaseRuns).flat();
    for (const agent of agents) {
      expect(['running', 'starting']).not.toContain(
        useAppStore.getState().agentTurnState[agent.id]?.kind,
      );
    }
  }, AUTO_WAIT);
  await vi.waitFor(() => expect(summarizerQueues.size).toBe(0), AUTO_WAIT);
});

describe('a Lead whose project works in its folder, on the real store', () => {
  it('holds the lease and reports the saved files', async () => {
    const booted = await boot({ projects: [site] });
    useAppStore.setState({
      readFolderTurnOfRun: async ({ runId }) => ({
        kind: 'saved',
        turn: aFolderTurn({
          runId,
          folderPath: SITE,
          changes: [
            aFolderChange({
              path: 'src/booking.ts',
              change: 'added',
              beforeHash: null,
              afterHash: 'b1',
            }),
          ],
        }),
      }),
      readFolderVersion: async () => ({ kind: 'text', text: 'one\ntwo\n', sizeBytes: 8 }),
    });

    await booted.runtime.say({ treeId: booted.treeId, text: GOAL });
    await leadDelegates({ booted, turn: 0 });
    await vi.waitFor(() => expect(turns.started).toHaveLength(2), AUTO_WAIT);

    const childRun = turns.started[1];
    const child = spawnOf(childRun);
    expect(child.workingDir).toBe(SITE);
    expect(child.writableRoots).toEqual([]);
    expect(child.writeSetLease?.entries.map((entry) => entry.path)).toEqual([SITE]);
    const [delegation] = await delegationsOf(booted);
    expect(delegation?.target).toMatchObject({
      mountId: folderPlaceIdOf({ projectId: site.id }),
      worktreePath: SITE,
    });
    expect(await rowsOf({ sql: 'SELECT id FROM session_worktrees', params: [] })).toEqual([]);

    turns.texts.set(
      childRun ?? '',
      `<<outcome>>Added the booking form<</outcome>>\n<<step-done id="${delegation?.childAgentId}">>`,
    );
    finishRun(childRun ?? '');
    await vi.waitFor(
      async () =>
        expect((await delegationsOf(booted))[0]?.result).toMatchObject({
          verified: {
            changedFiles: [{ path: 'src/booking.ts', change: 'added', added: 2, removed: 0 }],
            changedTotals: { files: 1, added: 2, removed: 0 },
          },
        }),
      AUTO_WAIT,
    );
    expect(await refusalTexts(booted)).toEqual([]);
  });

  it('a given up start does not spawn', async () => {
    const booted = await boot({ projects: [site] });
    storySpies.acquireWriteSet.mockImplementation(async () => ({
      isGranted: false,
      entries: [],
      blockedPath: SITE,
      blockedBy: 'agent-of-another-session',
    }));

    await booted.runtime.say({ treeId: booted.treeId, text: GOAL });
    await leadDelegates({ booted, turn: 0 });
    const childOf = async () => (await delegationsOf(booted))[0]?.childAgentId;
    await vi.waitFor(async () => {
      const childAgentId = await childOf();
      expect(
        childAgentId === undefined
          ? undefined
          : useAppStore.getState().agentWriterWait[childAgentId],
      ).toMatchObject({ blockedPath: SITE });
    }, AUTO_WAIT);

    const realNow = Date.now;
    const later = vi.spyOn(Date, 'now').mockImplementation(() => realNow() + 32 * 60_000);
    try {
      await vi.waitFor(async () => {
        const childAgentId = await childOf();
        expect(
          childAgentId === undefined
            ? undefined
            : useAppStore.getState().agentWriterWait[childAgentId],
        ).toBeUndefined();
      }, AUTO_WAIT);
      storySpies.acquireWriteSet.mockImplementation(
        async ({ paths, holder }: Readonly<{ paths: ReadonlyArray<string>; holder: string }>) => ({
          isGranted: true,
          entries: paths.map((path) => ({ path, token: `token:${holder}` })),
          blockedPath: null,
          blockedBy: null,
        }),
      );
      await booted.runtime.settled();
    } finally {
      later.mockRestore();
    }

    const childAgentId = await childOf();
    expect(
      storySpies.runTurn.mock.calls.filter((call) => call[0]?.agentId === childAgentId),
    ).toEqual([]);
  });

  it('an old question can be answered with a folder', async () => {
    const booted = await boot({ projects: [site, notes] });
    await booted.runtime.say({ treeId: booted.treeId, text: GOAL });
    await leadDelegates({ booted, turn: 0 });
    await vi.waitFor(async () => expect(await refusalTexts(booted)).toHaveLength(1), AUTO_WAIT);
    expect((await refusalTexts(booted))[0]).toContain('mount_ambiguous');
    expect(await delegationsOf(booted)).toEqual([]);

    await booted.runtime.say({ treeId: booted.treeId, text: 'Use acme-notes.' });
    await leadDelegates({ booted, turn: 1, mount: 'acme-notes' });

    await vi.waitFor(
      async () =>
        expect((await delegationsOf(booted))[0]?.target).toMatchObject({ worktreePath: NOTES }),
      AUTO_WAIT,
    );
  });
});
