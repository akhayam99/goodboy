import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject, insertSessionMount, insertWorkspace, type Database } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type MountId,
  type ProjectId,
  type SessionId,
} from '@goodboy/types';
import { TEST_NOW, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryProject,
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  storySqlite,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from './storyHarness';

type Envelope = Readonly<Record<string, unknown>>;
type Listener = (event: { readonly payload: Envelope }) => void;

const { listeners } = vi.hoisted(() => ({
  listeners: new Array<{ readonly name: string; readonly callback: Listener }>(),
}));

vi.mock('@tauri-apps/api/core', async () => (await import('./storyHarness')).tauriCoreModuleMock());
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (name: string, callback: Listener) => {
    listeners.push({ name, callback });
    return () => undefined;
  }),
  emit: vi.fn(async () => undefined),
}));
vi.mock('../shared/lib/db', async () => (await import('./storyHarness')).sqliteDbLibModuleMock());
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
vi.mock('../shared/lib/repo', async () => (await import('./storyHarness')).repoModuleMock());

const GIT_MS = 130;
const FOLDER = '/work/harborline/ledger-core/.goodboy/worktrees/export';

const workspace = buildStoryWorkspace({
  id: nextWorkspaceId(),
  name: 'Harborline',
  slug: 'harborline',
});

type Call = {
  readonly command: string;
  readonly gitWaves: number;
  readonly from: number;
};

const calls: Array<Call> = [];
let useAppStore: StoryStore;
let startAutoRuntime: typeof import('./runtime/auto/startAutoRuntime').startAutoRuntime;
const stops: Array<() => void> = [];

type WaitParams = {
  readonly ms: number;
};

const wait = ({ ms }: WaitParams): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

type TimedParams = {
  readonly command: string;
  readonly gitWavesOf: (args: object) => number;
  readonly answer: () => unknown;
};

const timed =
  ({ command, gitWavesOf, answer }: TimedParams) =>
  async (args: unknown): Promise<unknown> => {
    const gitWaves = gitWavesOf(Object(args));
    calls.push({ command, gitWaves, from: performance.now() });
    await wait({ ms: gitWaves * GIT_MS });
    return answer();
  };

const STATUS = {
  branch: 'ak/ledger-export',
  head: 'abc123',
  headSubject: 'Add the export',
  upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
  mainDistance: { kind: 'known', ahead: 1, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  upstream: 'origin/ak/ledger-export',
  inProgress: null,
};

let runId = '';
let spawnedAt = 0;

const emit = (payload: Envelope): void => {
  for (const listener of listeners.filter((entry) => entry.name === 'turn_event')) {
    listener.callback({ payload });
  }
};

const emitLine = (line: unknown): void => emit({ runId, type: 'line', line: JSON.stringify(line) });

beforeAll(async () => {
  useAppStore = await importStore();
  ({ startAutoRuntime } = await import('./runtime/auto/startAutoRuntime'));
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
  const routing = await import('../features/providers/routing');
  vi.mocked(routing.resolveProviderForTurn).mockResolvedValue({
    selectedProvider: 'anthropic',
    selectedModel: 'claude-sonnet-5-5',
    reason: 'preferred',
    fallbackUsed: false,
  });
  storySpies.scratchDirPrepare.mockResolvedValue('/tmp/goodboy-root/scratch/harborline');
  calls.length = 0;
  runId = '';
  stubStoryInvoke({
    workspaces_with_unread: [],
    worktree_inspect: timed({
      command: 'worktree_inspect',
      gitWavesOf: () => 0,
      answer: () => ({
        kind: 'registered',
        path: FOLDER,
        isMain: false,
        isLocked: false,
        lockReason: null,
      }),
    }),
    worktree_branch: timed({
      command: 'worktree_branch',
      gitWavesOf: () => 0,
      answer: () => STATUS.branch,
    }),
    worktree_git_common_dir: timed({
      command: 'worktree_git_common_dir',
      gitWavesOf: () => 1,
      answer: () => '/work/harborline/ledger-core/.git',
    }),
    worktree_git_dir: timed({
      command: 'worktree_git_dir',
      gitWavesOf: () => 1,
      answer: () => '/work/harborline/ledger-core/.git/worktrees/export',
    }),
    worktree_snapshot: timed({
      command: 'worktree_snapshot',
      gitWavesOf: () => 2,
      answer: () => ({ head: 'abc123', entries: [], isPartial: false }),
    }),
    worktree_turn_files: timed({
      command: 'worktree_turn_files',
      gitWavesOf: () => 3,
      answer: () => ({ own: [], fromBase: [], isPartial: false }),
    }),
    worktree_status: timed({
      command: 'worktree_status',
      gitWavesOf: (args) => (Reflect.get(args, 'baseBranch') == null ? 3 : 1),
      answer: () => STATUS,
    }),
    worktree_changed_files: timed({
      command: 'worktree_changed_files',
      gitWavesOf: () => 3,
      answer: () => ({ paths: [], entries: [], additions: 0, deletions: 0, numstat: '' }),
    }),
    worktree_repo_default_base_branch: timed({
      command: 'worktree_repo_default_base_branch',
      gitWavesOf: () => 1,
      answer: () => 'main',
    }),
    turn_list_live: () => [],
    turn_delivery_lookup: () => (runId === '' ? null : { runId, isLive: true }),
    turn_spawn: (args: unknown) => {
      runId = String(Reflect.get(Object(Reflect.get(Object(args), 'args')), 'runId'));
      spawnedAt = performance.now();
      return runId;
    },
    turn_cancel: () => {
      calls.push({ command: 'turn_cancel', gitWaves: 0, from: performance.now() });
      setTimeout(() => emit({ runId, type: 'end', exit_code: 0, stderr: '' }), 0);
    },
    turn_release: () => undefined,
  });
});

afterEach(() => {
  vi.useRealTimers();
  for (const stop of stops.splice(0)) {
    stop();
  }
  listeners.length = 0;
});

type Lead = Readonly<{
  db: Database;
  sessionId: SessionId;
  agentId: AgentId;
}>;

const bootLead = async (): Promise<Lead> => {
  const db = storySqlite();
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
    kind: 'repo',
    rootPath: '/work/harborline/ledger-core',
  });
  await insertProject({ db, project });
  await insertSessionMount({
    db,
    mount: {
      id: brandId<MountId>({ value: 'mount-ledger-core' }),
      sessionId: session.id,
      projectId: project.id,
      worktreePath: FOLDER,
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
  useAppStore.setState((state) => ({
    projects: [project],
    sessionPhaseRuns: { ...state.sessionPhaseRuns, [session.id]: [{ ...agent, kind: 'auto' }] },
  }));
  await useAppStore.getState().loadSessionMounts({ sessionId: session.id });
  stops.push(await startAutoRuntime({ isEnabled: true, tickMs: 60_000 }));
  return { db, sessionId: session.id, agentId: agent.id };
};

describe('the wait around a turn of the Lead when every git process takes 130 ms', () => {
  it('starts within a second of the prompt and is free within a second of the last text', async () => {
    const lead = await bootLead();
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'],
    });
    await vi.advanceTimersByTimeAsync(1500);
    calls.length = 0;
    const sentAt = performance.now();
    const sent = useAppStore.getState().sendTurn({
      sessionId: lead.sessionId,
      agentId: lead.agentId,
      content: 'Add the late fees column',
      origin: 'operator',
    });
    await vi.waitFor(() => expect(runId).not.toBe(''), { timeout: 20_000, interval: 5 });

    expect(calls.filter((call) => call.command === 'worktree_status')).toEqual([
      expect.objectContaining({ gitWaves: 1 }),
    ]);
    expect(spawnedAt - sentAt).toBeLessThan(1000);
    await vi.advanceTimersByTimeAsync(600);
    await sent;

    emitLine({ type: 'system', subtype: 'init', session_id: 'session-1' });
    emitLine({
      type: 'assistant',
      message: { id: 'msg-1', content: [{ type: 'text', text: 'The column is in.' }] },
    });
    emitLine({ type: 'result', subtype: 'success', usage: { input_tokens: 5, output_tokens: 9 } });
    const answeredAt = performance.now();
    await vi.waitFor(
      async () => {
        expect(
          await lead.db.select("SELECT id FROM messages WHERE role = 'assistant'"),
        ).toHaveLength(1);
        expect(await lead.db.select('SELECT phase FROM auto_trees')).not.toMatchObject([
          { phase: 'deciding' },
        ]);
      },
      { timeout: 20_000, interval: 5 },
    );

    const freeAfterMs = performance.now() - answeredAt;
    expect(freeAfterMs).toBeLessThan(1000);
    await vi.advanceTimersByTimeAsync(600);
  }, 60_000);
});
