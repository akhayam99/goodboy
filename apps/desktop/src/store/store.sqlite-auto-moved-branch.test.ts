import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject, insertWorkspace } from '@goodboy/db';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { brandId, type MountId, type ProjectId, type SessionId } from '@goodboy/types';
import { forkAutoBranch } from './runtime/auto/mount/forkAutoBranch';
import { mountAutoProject } from './runtime/auto/mount/mountAutoProject';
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
vi.mock('../features/worktree/worktree', async () => ({
  ...(await import('./storyHarness')).worktreeModuleMock(),
  worktreeBranch: async ({ worktreePath }: DiskParams) => diskBranches.get(worktreePath) ?? null,
  worktreeStatus: async ({ worktreePath }: DiskParams) => ({
    branch: diskBranches.get(worktreePath) ?? null,
    workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0 },
  }),
}));
vi.mock('../shared/lib/repo', async () => (await import('./storyHarness')).repoModuleMock());
vi.mock('../features/plans/plans', async () => (await import('./storyHarness')).plansModuleMock());

type DiskParams = {
  readonly worktreePath: string;
};

const workspace = buildStoryWorkspace({
  id: nextWorkspaceId(),
  name: 'Harborline',
  slug: 'harborline',
});
const ledger = buildStoryProject({
  id: brandId<ProjectId>({ value: 'project-ledger-core' }),
  workspaceId: workspace.id,
  name: 'ledger-core',
  kind: 'repo',
  rootPath: '/work/harborline/ledger-core',
});
const FIRST = 'ak/retry-cap';
const OTHER = 'ak/late-fees';

let useAppStore: StoryStore;
let branchNames: ReadonlyArray<string> = [];
const diskBranches = new Map<string, string>();

type FolderRow = {
  readonly id: string;
  readonly branch: string;
  readonly worktree_path: string;
};

const foldersOf = (sessionId: SessionId): Promise<ReadonlyArray<FolderRow>> =>
  rowsOf<FolderRow>({
    sql: 'SELECT id, branch, worktree_path FROM session_worktrees WHERE session_id = ?',
    params: [sessionId],
  });

const open = ({ sessionId, branch }: { sessionId: SessionId; branch: string }) =>
  mountAutoProject({
    get: useAppStore.getState,
    params: { sessionId, name: 'ledger-core', branch, reason: 'Two fixes.', mode: 'mount' },
  });

const fork = ({ sessionId, branch }: { sessionId: SessionId; branch: string }) =>
  forkAutoBranch({
    get: useAppStore.getState,
    params: { sessionId, projectId: ledger.id, branch },
  });

const bootWithFirst = async (): Promise<SessionId> => {
  const { session } = await useAppStore.getState().createSession({
    workspaceId: workspace.id,
    goal: 'Cap the retries of the export',
    firstAgentKind: 'generic',
  });
  await open({ sessionId: session.id, branch: FIRST });
  branchNames = ['main', FIRST, OTHER];
  return session.id;
};

beforeAll(async () => {
  useAppStore = await importStore();
  const { listBranchNames } = await import('../features/worktree/worktree');
  vi.mocked(listBranchNames).mockImplementation(async () => branchNames);
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace });
  await insertProject({ db, project: ledger });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    projects: [ledger],
    sessions: [],
    archivedSessions: {},
    ...connectedAnthropicState(),
  });
  stubStoryInvoke({
    workspaces_with_unread: [],
    gh_run: { stdout: '', stderr: 'no git remotes found', exitCode: 1 },
  });
  storySpies.scratchDirPrepare.mockResolvedValue('/tmp/goodboy-root/scratch/harborline');
  branchNames = [];
  diskBranches.clear();
  let made = 0;
  storySpies.createWorktree.mockReset();
  storySpies.createWorktree.mockImplementation(async (args: unknown) => {
    made += 1;
    const branchName = String(Reflect.get(Object(args), 'branchName'));
    const worktreePath = `/work/harborline/ledger-core/.goodboy/worktrees/folder-${made}`;
    diskBranches.set(worktreePath, branchName);
    return { worktreePath, branchName, slug: `folder-${made}`, reused: false };
  });
});

describe('a branch whose folder was moved to another branch', () => {
  it('is opened in a folder of its own, never answered with the moved one', async () => {
    const sessionId = await bootWithFirst();
    const [first] = await foldersOf(sessionId);
    diskBranches.set(first?.worktree_path ?? '', OTHER);

    const mounted = await open({ sessionId, branch: FIRST });
    const child = await fork({ sessionId, branch: FIRST });

    expect(mounted).toMatchObject({ kind: 'mounted', branch: FIRST });
    const folders = await foldersOf(sessionId);
    expect(folders).toHaveLength(2);
    const own = folders.find((folder) => folder.id !== first?.id);
    expect(diskBranches.get(own?.worktree_path ?? '')).toBe(FIRST);
    expect(child).toMatchObject({ kind: 'forked', mountId: own?.id, branch: FIRST });
  });

  it('is opened in a folder of its own when git names no branch in the old one', async () => {
    const sessionId = await bootWithFirst();
    const [first] = await foldersOf(sessionId);
    diskBranches.delete(first?.worktree_path ?? '');

    const mounted = await open({ sessionId, branch: FIRST });
    const child = await fork({ sessionId, branch: FIRST });

    expect(mounted).toMatchObject({ kind: 'mounted', branch: FIRST });
    const own = (await foldersOf(sessionId)).find((folder) => folder.id !== first?.id);
    expect(diskBranches.get(own?.worktree_path ?? '')).toBe(FIRST);
    expect(child).toMatchObject({ kind: 'forked', mountId: own?.id, branch: FIRST });
  });

  it('gets a new folder when the session already follows the move', async () => {
    const sessionId = await bootWithFirst();
    const made = await fork({ sessionId, branch: OTHER });
    if (made.kind !== 'forked') {
      throw new Error('a folder was expected');
    }
    storySpies.changeWorktreeBranch.mockResolvedValue({ adopted: false });
    await useAppStore.getState().switchMount({
      sessionId,
      mountId: brandId<MountId>({ value: made.mountId }),
      branch: 'ak/audit-log',
      createNew: false,
    });
    const moved = (await foldersOf(sessionId)).find((folder) => folder.id === made.mountId);
    expect(moved?.branch).toBe('ak/audit-log');
    diskBranches.set(moved?.worktree_path ?? '', 'ak/audit-log');

    const again = await fork({ sessionId, branch: OTHER });

    expect(again).toMatchObject({ kind: 'forked', branch: OTHER });
    expect(again.kind === 'forked' && again.mountId).not.toBe(made.mountId);
    expect(await foldersOf(sessionId)).toHaveLength(3);
  });

  it('is not confused with a longer name that ends the same', async () => {
    const sessionId = await bootWithFirst();
    await open({ sessionId, branch: 'release/late-fees' });

    expect(await open({ sessionId, branch: 'late-fees' })).toMatchObject({ branch: 'late-fees' });
    expect(await foldersOf(sessionId)).toHaveLength(3);
  });
});
