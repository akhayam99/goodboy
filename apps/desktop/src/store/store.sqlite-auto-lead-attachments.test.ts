import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertWorkspace } from '@goodboy/db';
import { aProject, nextWorkspaceId } from '@goodboy/types/testing';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type MessageAttachment,
  type MountId,
  type ProjectId,
  type SessionId,
  type SessionMountView,
} from '@goodboy/types';
import { createRealAutoPorts } from './runtime/auto/createRealAutoPorts';
import { WORLD_TREE } from './runtime/auto/testing/autoWorld';
import { summarizerQueues } from './slices/turn/turnHelpers';
import {
  buildStoryWorkspace,
  connectedAnthropicState,
  emptyTurnStream,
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
const WORKTREE = '/tmp/goodboy-root/worktrees/ledger-core';
const STORED_PATH = '.goodboy/attachments/attachment-banner-banner.png';

let useAppStore: StoryStore;
let sessionId: SessionId;

beforeAll(async () => {
  useAppStore = await importStore();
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
  const budget = await import('../features/budget/budget');
  vi.mocked(budget.invokeCheckProviderBudget).mockResolvedValue({
    remainingUsd: null,
    pct: 0,
    exceeded: false,
    overThreshold: false,
    spentUsd: 0,
    capUsd: null,
    thresholdPct: null,
    windowStartMs: 0,
    windowEndMs: 0,
  });
  storySpies.scratchDirPrepare.mockResolvedValue(SCRATCH);
  stubStoryInvoke({ workspaces_with_unread: [] });
  storySpies.cancelTurn.mockResolvedValue(undefined);
  storySpies.listLiveRunIds.mockResolvedValue(new Set<string>());
  storySpies.runTurn.mockImplementation(() => emptyTurnStream());
  const { session } = await useAppStore.getState().createSession({
    workspaceId: workspace.id,
    goal: 'Reconcile the Harborline ledger export',
  });
  sessionId = session.id;
});

afterEach(async () => {
  await vi.waitFor(() => expect(summarizerQueues.size).toBe(0));
});

const IMAGES: ReadonlyArray<MessageAttachment> = [
  {
    id: 'attachment-banner',
    kind: 'image',
    fileName: 'banner.png',
    mimeType: 'image/png',
    relPath: STORED_PATH,
    dir: SCRATCH,
  },
];

const ledgerCoreMount = () => ({
  projectId: brandId<ProjectId>({ value: 'project-ledger-core' }),
  mountName: 'ledger-core',
  worktreePath: WORKTREE,
  repoRoot: '/tmp/goodboy-root/repos/ledger-core',
  branch: 'nw/fix-settlement-replay',
  mountId: brandId<MountId>({ value: 'mount-ledger-core' }),
  sessionId,
  lastWorktreePath: null,
  baseBranch: null,
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present' as const,
  revision: 0,
});

const ledgerCoreView = (): SessionMountView => {
  const { mountId, ...mount } = ledgerCoreMount();
  return {
    ...mount,
    id: mountId,
    repoSlug: null,
    createdAt: brandId<IsoDateTime>({ value: '2026-12-01T09:00:00.000Z' }),
    updatedAt: brandId<IsoDateTime>({ value: '2026-12-01T09:00:00.000Z' }),
  };
};

const mountLedgerCore = () => {
  useAppStore.setState({ sessionProjectMounts: { [sessionId]: [ledgerCoreMount()] } });
};

type DeliverParams = {
  readonly agentId: AgentId;
  readonly deliveryId: string;
  readonly text?: string;
  readonly titleText?: string;
  readonly images?: ReadonlyArray<MessageAttachment>;
  readonly loadSessionMounts?: () => Promise<ReadonlyArray<SessionMountView>>;
};

const deliver = async ({
  agentId,
  deliveryId,
  text = 'The banner overlaps the totals.',
  titleText,
  images = IMAGES,
  loadSessionMounts = async () => [],
}: DeliverParams) => {
  const ports = createRealAutoPorts({
    db: storySqlite(),
    getState: useAppStore.getState,
    sendTurn: (input) => useAppStore.getState().sendTurn(input),
    cancelTurnConfirmed: (params) => useAppStore.getState().cancelTurnConfirmed(params),
    loadSessionMounts,
    refreshAgents: async () => undefined,
    noteAgentMoved: vi.fn(),
    refreshSessionArtifacts: async () => undefined,
    lookupDeliveryRun: async () => ({ runId: 'run-lead', isLive: true }),
    worktreeSnapshot: async () => ({ head: 'abc123', entries: [], isPartial: false }),
    worktreeDiffRange: async () => '',
    worktreeDiffFromMergeBase: async () => '',
    worktreeCommitRange: async () => [],
    repoDefaultBaseBranch: async () => null,
    worktreeStatus: async () => ({}),
    worktreeBranch: async () => 'ak/ledger-export',
    worktreeRemoteHead: async () => null,
    listLiveRunIds: async () => new Set<string>(),
    isPlanApprovalRequired: () => true,
    sleep: async () => undefined,
    nowMs: Date.now,
    newId: () => crypto.randomUUID(),
  });
  storySpies.runTurn.mockClear();
  const outcome = await ports.startAutoTurn({
    treeId: WORLD_TREE,
    agentId,
    sessionId,
    generation: 1,
    runId: `run-${deliveryId}`,
    deliveryId,
    text,
    ...(titleText !== undefined && { titleText }),
    images,
    onEnded: () => undefined,
  });
  if (outcome.kind === 'refused') {
    return outcome;
  }
  await vi.waitFor(() => expect(storySpies.runTurn).toHaveBeenCalled());
  return storySpies.runTurn.mock.calls[0]?.[0];
};

type SpawnLike = {
  readonly workingDir?: string;
  readonly prompt?: string;
  readonly readRoots?: ReadonlyArray<string>;
};

const namedPath = (spawn: SpawnLike | undefined): string | undefined =>
  spawn?.prompt
    ?.split('\n')
    .find((line) => line.startsWith('- '))
    ?.slice(2);

const isReadable = (spawn: SpawnLike | undefined): boolean => {
  const path = namedPath(spawn);
  const dir = spawn?.workingDir;
  if (path === undefined || dir === undefined) {
    return false;
  }
  const absolute = path.startsWith('/') ? path : `${dir}/${path}`;
  return [dir, ...(spawn?.readRoots ?? [])].some((root) => absolute.startsWith(`${root}/`));
};

describe('the images a Lead turn is given, in a session with a mounted project', () => {
  it('names a path the Lead can read, on the first message and on the next one', async () => {
    const agentId = await useAppStore
      .getState()
      .spawnAgent(sessionId, { name: 'Lead', kindOverride: 'auto' });
    mountLedgerCore();

    const first = await deliver({ agentId, deliveryId: 'outbox-1' });
    expect(first?.confinedRole).toBe('auto');
    expect(first?.workingDir).toBe(WORKTREE);
    expect(isReadable(first)).toBe(true);

    const second = await deliver({ agentId, deliveryId: 'outbox-2' });
    expect(second?.workingDir).toBe(WORKTREE);
    expect(isReadable(second)).toBe(true);
  });

  it('copies the image into the mounted worktree and names the copy', async () => {
    const agentId = await useAppStore
      .getState()
      .spawnAgent(sessionId, { name: 'Lead', kindOverride: 'auto' });
    mountLedgerCore();
    storySpies.writeAttachment.mockClear();

    const spawn = await deliver({ agentId, deliveryId: 'outbox-3' });

    expect(storySpies.writeAttachment).toHaveBeenCalledWith(
      expect.objectContaining({ worktreeDir: WORKTREE }),
    );
    expect(namedPath(spawn)?.startsWith('/')).toBe(false);
  });

  it('names a path the Lead can read while no mount is loaded in the store yet', async () => {
    const agentId = await useAppStore
      .getState()
      .spawnAgent(sessionId, { name: 'Lead', kindOverride: 'auto' });
    useAppStore.setState({ sessionProjectMounts: { [sessionId]: [] }, sessionMounts: {} });

    const spawn = await deliver({ agentId, deliveryId: 'outbox-4' });

    expect(spawn?.workingDir).toBe(SCRATCH);
    expect(isReadable(spawn)).toBe(true);
  });

  it('names a path the Lead can read when the workspace folder is its working dir', async () => {
    const agentId = await useAppStore
      .getState()
      .spawnAgent(sessionId, { name: 'Lead', kindOverride: 'auto' });
    useAppStore.setState({
      sessionProjectMounts: { [sessionId]: [] },
      sessionMounts: {},
      projects: [
        aProject({
          workspaceId: workspace.id,
          name: 'harborline-notes',
          rootPath: '/tmp/Documents/harborline-notes',
          kind: 'folder',
        }),
      ],
    });

    const spawn = await deliver({ agentId, deliveryId: 'outbox-5' });

    expect(spawn?.workingDir).toBe('/tmp/Documents/harborline-notes');
    expect(spawn?.readRoots).toEqual([`${SCRATCH}/.goodboy/attachments`]);
    expect(isReadable(spawn)).toBe(true);
  });
});

const LEDGER_BLOCK = 'Artifacts in this tree\n- plan.md (draft)\n- notes.md (final)\n\n';

const goalOf = () => useAppStore.getState().sessions.find((item) => item.id === sessionId)?.goal;

describe('the title of a new Lead session', () => {
  it('comes from what the user wrote, not from the block the delivery starts with', async () => {
    const agentId = await useAppStore
      .getState()
      .spawnAgent(sessionId, { name: 'Lead', kindOverride: 'auto' });

    await deliver({
      agentId,
      deliveryId: 'outbox-title-1',
      text: `${LEDGER_BLOCK}Fix the settlement replay in ledger-core`,
      titleText: 'Fix the settlement replay in ledger-core',
      images: [],
    });

    await vi.waitFor(() => expect(goalOf()).not.toBe('Reconcile the Harborline ledger export'));
    expect(goalOf()).toContain('settlement replay');
    expect(goalOf()).not.toContain('Artifacts in this tree');
    const names = useAppStore.getState().sessionPhaseRuns[sessionId]?.map((run) => run.name);
    expect(names).not.toContain('Artifacts in this tree');
  });

  it('renames nothing when the Lead turn carries no user text', async () => {
    const agentId = await useAppStore
      .getState()
      .spawnAgent(sessionId, { name: 'Lead', kindOverride: 'auto' });

    await deliver({
      agentId,
      deliveryId: 'outbox-title-2',
      text: `${LEDGER_BLOCK}A delegated run came back.`,
      titleText: '',
      images: [],
    });
    await vi.waitFor(() => expect(storySpies.runTurn).toHaveBeenCalled());

    expect(goalOf()).toBe('Reconcile the Harborline ledger export');
    const names = useAppStore.getState().sessionPhaseRuns[sessionId]?.map((run) => run.name);
    expect(names).not.toContain('Artifacts in this tree');
  });
});

describe('a Lead turn in a session whose mounts are not loaded yet', () => {
  const spawnLead = () =>
    useAppStore.getState().spawnAgent(sessionId, { name: 'Lead', kindOverride: 'auto' });

  const unloadMounts = () => {
    useAppStore.setState((state) => ({
      sessionMounts: Object.fromEntries(
        Object.entries(state.sessionMounts).filter(([key]) => key !== sessionId),
      ),
    }));
  };

  it('loads the mounts first and runs in the mounted worktree, not in scratch', async () => {
    const agentId = await spawnLead();
    unloadMounts();
    const loadSessionMounts = vi.fn(async () => {
      const view = ledgerCoreView();
      useAppStore.setState({ sessionMounts: { [sessionId]: [view] } });
      return [view];
    });

    const spawn = await deliver({ agentId, deliveryId: 'outbox-load-1', loadSessionMounts });

    expect(loadSessionMounts).toHaveBeenCalledTimes(1);
    expect(spawn).toMatchObject({ workingDir: WORKTREE });
  });

  it('does not load them again when the store already holds them', async () => {
    const agentId = await spawnLead();
    useAppStore.setState({ sessionMounts: { [sessionId]: [ledgerCoreView()] } });
    const loadSessionMounts = vi.fn(async () => []);

    const spawn = await deliver({ agentId, deliveryId: 'outbox-load-2', loadSessionMounts });

    expect(loadSessionMounts).not.toHaveBeenCalled();
    expect(spawn).toMatchObject({ workingDir: WORKTREE });
  });

  it('refuses the turn and starts nowhere when the mounts cannot be loaded', async () => {
    const agentId = await spawnLead();
    unloadMounts();
    const loadSessionMounts = vi.fn(async (): Promise<ReadonlyArray<SessionMountView>> => {
      throw new Error('mounts unreadable');
    });

    await expect(
      deliver({ agentId, deliveryId: 'outbox-load-3', loadSessionMounts }),
    ).rejects.toThrow('mounts unreadable');
    expect(storySpies.runTurn).not.toHaveBeenCalled();
  });
});
