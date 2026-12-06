// @vitest-environment node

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
vi.mock('../features/plans/plans', async () => (await import('./storyHarness')).plansModuleMock());
vi.mock('../shared/lib/repo', async () => (await import('./storyHarness')).repoModuleMock());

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
import { TEST_NOW, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryProject,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  stubStoryInvoke,
  storySqlite,
  type StoryStore,
} from './storyHarness';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline-trip' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const CONTAINER_PATH = '/tmp/sessions/ledger-core-plan';
const API_PROJECT_ID = brandId<ProjectId>({ value: 'project-payments-api' });
const WEB_PROJECT_ID = brandId<ProjectId>({ value: 'project-notify-relay' });
const CONTAINER_MOUNT_ID = brandId<MountId>({ value: 'mount-container' });
const PROJECT_MOUNT_ID = brandId<MountId>({ value: 'mount-project' });
const API_MOUNT_ID = brandId<MountId>({ value: 'mount-payments-api' });
const WEB_MOUNT_ID = brandId<MountId>({ value: 'mount-notify-relay' });
const API_REPO_ROOT = '/repos/payments-api';
const WEB_REPO_ROOT = '/repos/notify-relay';
const API_WORKTREE_PATH = `${CONTAINER_PATH}/payments-api`;
const WEB_WORKTREE_PATH = `${CONTAINER_PATH}/notify-relay`;
const API_BRANCH = 'gb/payments-api-task';
const WEB_BRANCH = 'gb/notify-relay-task';

type ProjectSpec = {
  readonly id: ProjectId;
  readonly rootPath: string;
  readonly kind: 'repo' | 'folder';
  readonly name: string;
};

type MountSpec = {
  readonly mountId: MountId;
  readonly projectId: ProjectId | null;
  readonly mountName: string | null;
  readonly worktreePath: string;
  readonly branch: string;
};

type LayoutParams = {
  readonly projects: ReadonlyArray<ProjectSpec>;
  readonly mounts: ReadonlyArray<MountSpec>;
  readonly branch: string;
  readonly activeProjectId?: ProjectId;
};

type InvokeCall = {
  readonly command: string;
  readonly args: unknown;
};

type RemovalStubParams = {
  readonly failingPath?: string;
};

type PathOfParams = {
  readonly args: unknown;
};

const API_SPEC: ProjectSpec = {
  id: API_PROJECT_ID,
  rootPath: API_REPO_ROOT,
  kind: 'repo',
  name: 'payments-api',
};
const WEB_SPEC: ProjectSpec = {
  id: WEB_PROJECT_ID,
  rootPath: WEB_REPO_ROOT,
  kind: 'repo',
  name: 'notify-relay',
};
const FOLDER_SPEC: ProjectSpec = {
  id: API_PROJECT_ID,
  rootPath: '/root',
  kind: 'folder',
  name: 'project',
};

const containerOf = ({ branch }: { readonly branch: string }): MountSpec => ({
  mountId: CONTAINER_MOUNT_ID,
  projectId: null,
  mountName: null,
  worktreePath: CONTAINER_PATH,
  branch,
});

const API_MOUNT: MountSpec = {
  mountId: API_MOUNT_ID,
  projectId: API_PROJECT_ID,
  mountName: 'payments-api',
  worktreePath: API_WORKTREE_PATH,
  branch: API_BRANCH,
};
const WEB_MOUNT: MountSpec = {
  mountId: WEB_MOUNT_ID,
  projectId: WEB_PROJECT_ID,
  mountName: 'notify-relay',
  worktreePath: WEB_WORKTREE_PATH,
  branch: WEB_BRANCH,
};

let store: StoryStore;
const invokes: Array<InvokeCall> = [];

const callsOf = ({ command }: { readonly command: string }): ReadonlyArray<unknown> =>
  invokes.filter((call) => call.command === command).map((call) => call.args);

const pathOf = ({ args }: PathOfParams): string => {
  if (typeof args !== 'object' || args === null) {
    return '';
  }
  const direct = 'worktreePath' in args ? args.worktreePath : undefined;
  if (typeof direct === 'string') {
    return direct;
  }
  const nested = 'args' in args ? args.args : undefined;
  return typeof nested === 'object' && nested !== null && 'path' in nested
    ? String(nested.path)
    : '';
};

const stubDisk = ({ failingPath }: RemovalStubParams = {}) => {
  const recorded = (command: string, result: unknown) => (args: unknown) => {
    invokes.push({ command, args });
    return result;
  };
  stubStoryInvoke({
    session_dir_remove: recorded('session_dir_remove', null),
    scratch_dir_remove: recorded('scratch_dir_remove', null),
    worktree_tidy_goodboy: recorded('worktree_tidy_goodboy', null),
    file_versions_purge_session: recorded('file_versions_purge_session', null),
    worktree_orphans: [],
    worktree_directory_size: ({ path }: { path: string }) => ({
      path,
      sizeBytes: 1024,
      isPartial: false,
      exists: true,
    }),
    worktree_change_branch: recorded('worktree_change_branch', { adopted: false }),
    gh_run: recorded('gh_run', { stdout: '', stderr: 'no remote', exitCode: 1 }),
    git_push: (args: unknown) => {
      invokes.push({ command: 'git_push', args });
      return { stdout: '', stderr: '', exitCode: 0 };
    },
    worktree_remove_checked: (args: unknown) => {
      invokes.push({ command: 'worktree_remove_checked', args });
      const path = pathOf({ args });
      if (failingPath !== undefined && path === failingPath) {
        throw new Error('project removal failed');
      }
      return { kind: 'removed', path };
    },
  });
};

const mountRowOf = ({ spec, index }: { readonly spec: MountSpec; readonly index: number }) =>
  ({
    id: spec.mountId,
    sessionId: SESSION_ID,
    projectId: spec.projectId,
    worktreePath: spec.worktreePath,
    lastWorktreePath: spec.worktreePath,
    branch: spec.branch,
    baseBranch: null,
    parallelIndex: index,
    mountName: spec.mountName,
    repoSlug: null,
    isAttached: true,
    diskState: 'present',
    revision: 0,
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
  }) satisfies SessionMount;

const seedLayout = async ({ projects, mounts, branch, activeProjectId }: LayoutParams) => {
  const db = storySqlite();
  const workspace = buildStoryWorkspace({
    id: WORKSPACE_ID,
    name: 'Harborline',
    slug: 'harborline',
  });
  await insertWorkspace({ db, workspace });
  const projectRows = projects.map((spec) =>
    buildStoryProject({ ...spec, workspaceId: WORKSPACE_ID }),
  );
  for (const project of projectRows) {
    await insertProject({ db, project });
  }
  const session = aSession({
    id: SESSION_ID,
    workspaceId: WORKSPACE_ID,
    goal: 'plan a trip',
    state: { kind: 'idle', lastActivityAt: TEST_NOW },
    ...(activeProjectId === undefined ? {} : { activeProjectId }),
  });
  await insertSession(db, session);
  const specs = [containerOf({ branch }), ...mounts];
  const rows = specs.map((spec, index) => mountRowOf({ spec, index }));
  for (const mount of rows) {
    await insertSessionMount({ db, mount });
  }
  store.setState({
    workspaces: [workspace],
    currentWorkspaceId: WORKSPACE_ID,
    projects: projectRows,
    sessions: [session],
    archivedSessions: {},
    sessionBranches: { [SESSION_ID]: branch },
    sessionWorktrees: { [SESSION_ID]: specs.map((spec) => spec.worktreePath) },
    sessionProjectMounts: {
      [SESSION_ID]: rows.slice(1).flatMap((row) =>
        row.projectId === null || row.mountName === null
          ? []
          : [
              {
                mountId: row.id,
                sessionId: SESSION_ID,
                projectId: row.projectId,
                mountName: row.mountName,
                worktreePath: row.worktreePath,
                lastWorktreePath: row.worktreePath,
                repoRoot: projects.find((spec) => spec.id === row.projectId)?.rootPath ?? '',
                branch: row.branch,
                baseBranch: null,
                parallelIndex: row.parallelIndex,
                isAttached: true,
                diskState: 'present' as const,
                revision: 0,
              },
            ],
      ),
    },
    sessionActiveProject: activeProjectId === undefined ? {} : { [SESSION_ID]: activeProjectId },
  });
};

const mountStates = () =>
  rowsOf<{ id: string; is_attached: number; disk_state: string }>({
    sql: 'SELECT id, is_attached, disk_state FROM session_worktrees WHERE session_id = ? ORDER BY parallel_index',
    params: [SESSION_ID],
  });

const sessionFlags = () =>
  rowsOf<{ archived_at: number | null; deleted_at: number | null }>({
    sql: 'SELECT archived_at, deleted_at FROM sessions WHERE id = ?',
    params: [SESSION_ID],
  });

const notificationTitles = () =>
  rowsOf<{ title: string }>({ sql: 'SELECT title FROM notifications' });

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  invokes.length = 0;
  stubDisk();
});

describe('story: deleting a session that never did any work', () => {
  it('is a database and state operation with no worktree teardown', async () => {
    await seedLayout({ projects: [API_SPEC], mounts: [], branch: '' });

    await store.getState().deleteTask(SESSION_ID);

    expect(callsOf({ command: 'worktree_remove_checked' })).toEqual([]);
    expect(callsOf({ command: 'scratch_dir_remove' })).toEqual([{ sessionId: SESSION_ID }]);
    expect(await notificationTitles()).toEqual([]);
    expect((await sessionFlags())[0]?.deleted_at).not.toBeNull();
    expect(store.getState().sessions).toEqual([]);
  });
});

describe('story: a branchless folder session lives and dies without git', () => {
  it('never switches branch', async () => {
    await seedLayout({
      projects: [FOLDER_SPEC],
      mounts: [
        {
          mountId: PROJECT_MOUNT_ID,
          projectId: API_PROJECT_ID,
          mountName: 'project',
          worktreePath: `${CONTAINER_PATH}/project`,
          branch: '',
        },
      ],
      branch: '',
      activeProjectId: API_PROJECT_ID,
    });

    await store.getState().changeSessionBranch(SESSION_ID, {
      mountId: PROJECT_MOUNT_ID,
      branch: 'main',
      createNew: false,
    });

    expect(callsOf({ command: 'worktree_change_branch' })).toEqual([]);
    expect(store.getState().sessionBranches[SESSION_ID]).toBe('');
  });

  it('deletes without removing a git worktree, purging file versions instead', async () => {
    await seedLayout({
      projects: [FOLDER_SPEC],
      mounts: [
        {
          mountId: PROJECT_MOUNT_ID,
          projectId: API_PROJECT_ID,
          mountName: 'project',
          worktreePath: `${CONTAINER_PATH}/project`,
          branch: '',
        },
      ],
      branch: '',
      activeProjectId: API_PROJECT_ID,
    });

    await store.getState().deleteTask(SESSION_ID);

    expect(callsOf({ command: 'worktree_remove_checked' })).toEqual([]);
    expect(callsOf({ command: 'session_dir_remove' })).toEqual([
      { args: { sessionId: SESSION_ID, path: CONTAINER_PATH } },
      { args: { sessionId: SESSION_ID, path: `${CONTAINER_PATH}/project` } },
    ]);
    expect(callsOf({ command: 'file_versions_purge_session' })).toEqual([
      { args: { sessionId: SESSION_ID } },
    ]);
    expect((await sessionFlags())[0]?.deleted_at).not.toBeNull();
  });

  it('never refreshes a pull request', async () => {
    await seedLayout({
      projects: [FOLDER_SPEC],
      mounts: [
        {
          mountId: PROJECT_MOUNT_ID,
          projectId: API_PROJECT_ID,
          mountName: 'project',
          worktreePath: `${CONTAINER_PATH}/project`,
          branch: '',
        },
      ],
      branch: '',
      activeProjectId: API_PROJECT_ID,
    });

    await store.getState().refreshSessionPr(SESSION_ID);

    expect(callsOf({ command: 'gh_run' })).toEqual([]);
  });
});

describe('story: a repo-backed session keeps its git lifecycle', () => {
  it('still switches the mount branch and updates its database row', async () => {
    await seedLayout({
      projects: [API_SPEC],
      mounts: [API_MOUNT],
      branch: API_BRANCH,
      activeProjectId: API_PROJECT_ID,
    });

    await store
      .getState()
      .changeSessionBranch(SESSION_ID, { mountId: API_MOUNT_ID, branch: 'main', createNew: false });

    expect(callsOf({ command: 'worktree_change_branch' })).toEqual([
      {
        args: {
          repoPath: API_REPO_ROOT,
          worktreePath: API_WORKTREE_PATH,
          branch: 'main',
          createNew: false,
        },
      },
    ]);
    const rows = await rowsOf<{ branch: string }>({
      sql: 'SELECT branch FROM session_worktrees WHERE id = ?',
      params: [API_MOUNT_ID],
    });
    expect(rows).toEqual([{ branch: 'main' }]);
  });

  it('removes its mount worktree and the container on delete', async () => {
    await seedLayout({
      projects: [API_SPEC],
      mounts: [API_MOUNT],
      branch: API_BRANCH,
      activeProjectId: API_PROJECT_ID,
    });

    await store.getState().deleteTask(SESSION_ID);

    expect(callsOf({ command: 'worktree_remove_checked' })).toEqual([
      { repoPath: API_REPO_ROOT, worktreePath: API_WORKTREE_PATH, mode: 'safe' },
    ]);
    expect(callsOf({ command: 'session_dir_remove' })).toEqual([
      { args: { sessionId: SESSION_ID, path: CONTAINER_PATH } },
    ]);
    expect(callsOf({ command: 'file_versions_purge_session' })).toEqual([]);
    expect(await mountStates()).toEqual([
      { id: CONTAINER_MOUNT_ID, is_attached: 0, disk_state: 'removed' },
      { id: API_MOUNT_ID, is_attached: 0, disk_state: 'removed' },
    ]);
  });

  it('still refreshes its pull request against the mount repo', async () => {
    await seedLayout({
      projects: [API_SPEC],
      mounts: [API_MOUNT],
      branch: API_BRANCH,
      activeProjectId: API_PROJECT_ID,
    });

    await store.getState().refreshSessionPr(SESSION_ID);

    expect(callsOf({ command: 'gh_run' })).not.toEqual([]);
  });
});

describe('story: a two-project session routes git work through the active mount', () => {
  it('keeps the result of the pre-push hook for the pushed mount, in memory only', async () => {
    await seedLayout({
      projects: [API_SPEC, WEB_SPEC],
      mounts: [API_MOUNT, WEB_MOUNT],
      branch: API_BRANCH,
      activeProjectId: WEB_PROJECT_ID,
    });
    stubStoryInvoke({
      git_push: { stdout: '', stderr: 'pre-push hook declined: lint failed', exitCode: 1 },
    });

    const declined = await store
      .getState()
      .pushBranch({ sessionId: SESSION_ID, mountId: WEB_MOUNT_ID, mode: 'plain' });

    expect(declined.ok).toBe(false);
    expect(store.getState().mountLocalChecks[WEB_MOUNT_ID]).toMatchObject({
      outcome: 'declined',
      message: 'pre-push hook declined: lint failed',
    });

    stubStoryInvoke({
      git_push: { stdout: '', stderr: '', exitCode: 0 },
      gh_run: { stdout: '', stderr: 'no remote', exitCode: 1 },
    });
    await store
      .getState()
      .pushBranch({ sessionId: SESSION_ID, mountId: WEB_MOUNT_ID, mode: 'plain' });

    expect(store.getState().mountLocalChecks[WEB_MOUNT_ID]?.outcome).toBe('passed');
    expect(store.getState().mountLocalChecks[API_MOUNT_ID]).toBeUndefined();
  });

  it('resolves the pull request repo slug against the active mount worktree', async () => {
    await seedLayout({
      projects: [API_SPEC, WEB_SPEC],
      mounts: [API_MOUNT, WEB_MOUNT],
      branch: API_BRANCH,
      activeProjectId: WEB_PROJECT_ID,
    });

    await store.getState().refreshSessionPr(SESSION_ID);

    expect(callsOf({ command: 'gh_run' })).toContainEqual(
      expect.objectContaining({
        cwd: WEB_WORKTREE_PATH,
        workspaceId: WORKSPACE_ID,
        projectId: WEB_PROJECT_ID,
      }),
    );
  });

  it('changes the active mount branch and updates its database row', async () => {
    await seedLayout({
      projects: [API_SPEC, WEB_SPEC],
      mounts: [API_MOUNT, WEB_MOUNT],
      branch: API_BRANCH,
      activeProjectId: WEB_PROJECT_ID,
    });

    await store.getState().changeSessionBranch(SESSION_ID, {
      mountId: WEB_MOUNT_ID,
      branch: 'gb/notify-relay-next',
      createNew: false,
    });

    expect(callsOf({ command: 'worktree_change_branch' })).toEqual([
      {
        args: {
          repoPath: WEB_REPO_ROOT,
          worktreePath: WEB_WORKTREE_PATH,
          branch: 'gb/notify-relay-next',
          createNew: false,
        },
      },
    ]);
    const rows = await rowsOf<{ id: string; branch: string }>({
      sql: 'SELECT id, branch FROM session_worktrees WHERE id IN (?, ?) ORDER BY id',
      params: [API_MOUNT_ID, WEB_MOUNT_ID],
    });
    expect(rows).toEqual([
      { id: WEB_MOUNT_ID, branch: 'gb/notify-relay-next' },
      { id: API_MOUNT_ID, branch: API_BRANCH },
    ]);
  });

  it('removes every mount worktree and the container directory on delete', async () => {
    await seedLayout({
      projects: [API_SPEC, WEB_SPEC],
      mounts: [API_MOUNT, WEB_MOUNT],
      branch: API_BRANCH,
      activeProjectId: WEB_PROJECT_ID,
    });

    await store.getState().deleteTask(SESSION_ID);

    expect(callsOf({ command: 'worktree_remove_checked' })).toEqual([
      { repoPath: API_REPO_ROOT, worktreePath: API_WORKTREE_PATH, mode: 'safe' },
      { repoPath: WEB_REPO_ROOT, worktreePath: WEB_WORKTREE_PATH, mode: 'safe' },
    ]);
    expect(callsOf({ command: 'worktree_tidy_goodboy' })).toEqual([
      { repoPath: API_REPO_ROOT },
      { repoPath: WEB_REPO_ROOT },
    ]);
    expect(callsOf({ command: 'session_dir_remove' })).toEqual([
      { args: { sessionId: SESSION_ID, path: CONTAINER_PATH } },
    ]);
    expect((await sessionFlags())[0]?.deleted_at).not.toBeNull();
  });

  it('keeps every worktree and the container on disk when the session is archived', async () => {
    await seedLayout({
      projects: [API_SPEC, WEB_SPEC],
      mounts: [API_MOUNT, WEB_MOUNT],
      branch: API_BRANCH,
      activeProjectId: WEB_PROJECT_ID,
    });

    await store.getState().archiveTask(SESSION_ID);

    expect((await sessionFlags())[0]?.archived_at).not.toBeNull();
    expect((await sessionFlags())[0]?.deleted_at).toBeNull();
    expect(callsOf({ command: 'worktree_remove_checked' })).toEqual([]);
    expect(callsOf({ command: 'session_dir_remove' })).toEqual([]);
    expect(callsOf({ command: 'worktree_tidy_goodboy' })).toEqual([]);
  });

  it('continues container cleanup when one mount removal fails, and retains its path', async () => {
    await seedLayout({
      projects: [API_SPEC, WEB_SPEC],
      mounts: [API_MOUNT, WEB_MOUNT],
      branch: API_BRANCH,
      activeProjectId: WEB_PROJECT_ID,
    });
    stubDisk({ failingPath: API_WORKTREE_PATH });

    await store.getState().deleteTask(SESSION_ID);

    expect(callsOf({ command: 'worktree_remove_checked' })).toHaveLength(2);
    expect(callsOf({ command: 'session_dir_remove' })).toHaveLength(1);
    expect(await notificationTitles()).toEqual([{ title: "Couldn't remove 1 session paths" }]);
    const retained = await listRetainedWorktreePaths({
      db: storySqlite(),
      workspaceId: WORKSPACE_ID,
    });
    expect(retained.map((entry) => entry.worktreePath)).toEqual([API_WORKTREE_PATH]);
    expect((await mountStates()).find((row) => row.id === API_MOUNT_ID)?.disk_state).toBe(
      'present',
    );
  });
});

describe('story: deleting a session created before project mounts existed', () => {
  it('removes a legacy mount row through its project name', async () => {
    await seedLayout({
      projects: [API_SPEC],
      mounts: [{ ...API_MOUNT, projectId: null }],
      branch: API_BRANCH,
      activeProjectId: API_PROJECT_ID,
    });

    await store.getState().deleteTask(SESSION_ID);

    expect(callsOf({ command: 'worktree_remove_checked' })).toEqual([
      { repoPath: API_REPO_ROOT, worktreePath: API_WORKTREE_PATH, mode: 'safe' },
    ]);
    expect(callsOf({ command: 'session_dir_remove' })).toEqual([
      { args: { sessionId: SESSION_ID, path: CONTAINER_PATH } },
    ]);
    expect((await sessionFlags())[0]?.deleted_at).not.toBeNull();
  });

  it('falls back to a plain directory removal when no project matches the row', async () => {
    await seedLayout({
      projects: [API_SPEC],
      mounts: [
        {
          mountId: PROJECT_MOUNT_ID,
          projectId: null,
          mountName: null,
          worktreePath: `${CONTAINER_PATH}/mystery`,
          branch: '',
        },
      ],
      branch: '',
      activeProjectId: API_PROJECT_ID,
    });

    await store.getState().deleteTask(SESSION_ID);

    expect(callsOf({ command: 'worktree_remove_checked' })).toEqual([]);
    expect(callsOf({ command: 'session_dir_remove' })).toEqual([
      { args: { sessionId: SESSION_ID, path: CONTAINER_PATH } },
      { args: { sessionId: SESSION_ID, path: `${CONTAINER_PATH}/mystery` } },
    ]);
    expect((await sessionFlags())[0]?.deleted_at).not.toBeNull();
  });
});
