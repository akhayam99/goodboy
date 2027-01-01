// @vitest-environment node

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
vi.mock('../../../features/plans/plans', async () =>
  (await import('../../storyHarness')).plansModuleMock(),
);
vi.mock('../../../shared/lib/repo', async () =>
  (await import('../../storyHarness')).repoModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  insertProject,
  insertSession,
  insertSessionMount,
  insertWorkspace,
  listRetainedWorktreePaths,
} from '@goodboy/db';
import {
  brandId,
  type MountId,
  type ProjectId,
  type SessionId,
  type SessionMount,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession, TEST_NOW } from '@goodboy/types/testing';
import {
  buildStoryProject,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  STORE_IMPORT_TIMEOUT_MS,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';

const SESSION_ID = brandId<SessionId>({ value: 'session-study-plan' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const LEDGER_ID = brandId<ProjectId>({ value: 'project-ledger-core' });
const SESSION_FOLDER = '/notes/sessions/study-plan';
const WORKTREE = `${SESSION_FOLDER}/ledger-core`;

type MountParams = {
  readonly id: string;
  readonly projectId: ProjectId | null;
  readonly worktreePath: string;
  readonly index: number;
};

const mountAt = ({ id, projectId, worktreePath, index }: MountParams) =>
  ({
    id: brandId<MountId>({ value: id }),
    sessionId: SESSION_ID,
    projectId,
    worktreePath,
    lastWorktreePath: worktreePath,
    branch: projectId === null ? '' : 'gb/study-plan',
    baseBranch: null,
    parallelIndex: index,
    mountName: projectId === null ? null : 'ledger-core',
    repoSlug: null,
    isAttached: true,
    diskState: 'present',
    revision: 0,
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
  }) satisfies SessionMount;

const FOLDER_MOUNT = mountAt({
  id: 'mount-folder',
  projectId: null,
  worktreePath: SESSION_FOLDER,
  index: 0,
});
const LEDGER_MOUNT = mountAt({
  id: 'mount-ledger-core',
  projectId: LEDGER_ID,
  worktreePath: WORKTREE,
  index: 1,
});

type SeedParams = { readonly mounts: ReadonlyArray<SessionMount> };

const seed = async ({ mounts }: SeedParams) => {
  const db = storySqlite();
  const workspace = buildStoryWorkspace({
    id: WORKSPACE_ID,
    name: 'Harborline',
    slug: 'harborline',
  });
  const project = buildStoryProject({
    id: LEDGER_ID,
    workspaceId: WORKSPACE_ID,
    rootPath: '/repos/ledger-core',
    kind: 'repo',
    name: 'ledger-core',
  });
  const session = aSession({
    id: SESSION_ID,
    workspaceId: WORKSPACE_ID,
    goal: 'plan the exam',
    state: { kind: 'idle', lastActivityAt: TEST_NOW },
  });
  await insertWorkspace({ db, workspace });
  await insertProject({ db, project });
  await insertSession(db, session);
  for (const mount of mounts) {
    await insertSessionMount({ db, mount });
  }
  store.setState({
    workspaces: [workspace],
    currentWorkspaceId: WORKSPACE_ID,
    projects: [project],
    sessions: [session],
    archivedSessions: {},
    sessionBranches: { [SESSION_ID]: '' },
  });
};

type StubParams = {
  readonly removeFolder: () => null;
  readonly worktree: Readonly<{ kind: string; path: string; reasons?: ReadonlyArray<string> }>;
};

const removals: Array<string> = [];

const stubDisk = ({ removeFolder, worktree }: StubParams) => {
  stubStoryInvoke({
    session_dir_remove: () => {
      removals.push('folder');
      return removeFolder();
    },
    worktree_remove_checked: () => {
      removals.push('worktree');
      return worktree;
    },
    scratch_dir_remove: null,
    worktree_tidy_goodboy: null,
    file_versions_purge_session: null,
    worktree_orphans: [],
    worktree_directory_size: ({ path }: { readonly path: string }) => ({
      path,
      sizeBytes: 1024,
      isPartial: false,
      exists: true,
    }),
  });
};

const mountStates = () =>
  rowsOf<{ id: string; is_attached: number; disk_state: string }>({
    sql: 'SELECT id, is_attached, disk_state FROM session_worktrees WHERE session_id = ? ORDER BY parallel_index',
    params: [SESSION_ID],
  });

const notices = () => rowsOf<{ body: string }>({ sql: 'SELECT body FROM notifications' });

const retainedPaths = async () =>
  (await listRetainedWorktreePaths({ db: storySqlite(), workspaceId: WORKSPACE_ID })).map(
    (row) => row.worktreePath,
  );

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  removals.length = 0;
});

describe('deleting an old session keeps what is not its own', () => {
  it('only lets go of a folder that is a project now, with no notice', async () => {
    await seed({ mounts: [FOLDER_MOUNT] });
    stubDisk({
      removeFolder: () => {
        throw { kind: 'project_folder', message: 'this folder is a project now, so it stays' };
      },
      worktree: { kind: 'removed', path: WORKTREE },
    });

    await store.getState().deleteTask(SESSION_ID);

    expect(await mountStates()).toEqual([
      { id: FOLDER_MOUNT.id, is_attached: 0, disk_state: 'present' },
    ]);
    expect(await notices()).toEqual([]);
    expect(await retainedPaths()).toEqual([]);
    expect(store.getState().sessions).toEqual([]);
  });

  it('only lets go of a worktree a project uses, with no notice', async () => {
    await seed({ mounts: [LEDGER_MOUNT] });
    stubDisk({
      removeFolder: () => null,
      worktree: { kind: 'kept', path: WORKTREE, reasons: ['used-by-project'] },
    });

    await store.getState().deleteTask(SESSION_ID);

    expect(await mountStates()).toEqual([
      { id: LEDGER_MOUNT.id, is_attached: 0, disk_state: 'present' },
    ]);
    expect(await notices()).toEqual([]);
    expect(await retainedPaths()).toEqual([]);
    expect(store.getState().sessions).toEqual([]);
  });

  it('keeps the folder around a worktree that holds changes', async () => {
    await seed({ mounts: [FOLDER_MOUNT, LEDGER_MOUNT] });
    stubDisk({
      removeFolder: () => {
        throw { kind: 'holds_worktree', message: 'a worktree is still in this folder' };
      },
      worktree: { kind: 'kept', path: WORKTREE, reasons: ['unstaged-changes'] },
    });

    await store.getState().deleteTask(SESSION_ID);

    expect(removals).toEqual(['worktree', 'folder']);
    expect(await mountStates()).toEqual([
      { id: FOLDER_MOUNT.id, is_attached: 0, disk_state: 'present' },
      { id: LEDGER_MOUNT.id, is_attached: 0, disk_state: 'present' },
    ]);
    expect((await notices())[0]?.body).toContain(`${WORKTREE}: unstaged-changes`);
    expect([...(await retainedPaths())].sort()).toEqual([SESSION_FOLDER, WORKTREE]);
  });

  it('removes the folder once the worktree inside it is gone', async () => {
    await seed({ mounts: [FOLDER_MOUNT, LEDGER_MOUNT] });
    stubDisk({ removeFolder: () => null, worktree: { kind: 'removed', path: WORKTREE } });

    await store.getState().deleteTask(SESSION_ID);

    expect(removals).toEqual(['worktree', 'folder']);
    expect(await notices()).toEqual([]);
  });
});
