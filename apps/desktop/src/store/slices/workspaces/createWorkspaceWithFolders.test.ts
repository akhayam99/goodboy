import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getWorkspaceById, insertProject, insertWorkspace } from '@goodboy/db';
import { brandId, type FolderGitProbe, type ProjectId, type WorkspaceId } from '@goodboy/types';
import {
  buildStoryProject,
  buildStoryWorkspace,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  STORE_IMPORT_TIMEOUT_MS,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';
import { PREFERRED_LANGUAGE_KEY } from '../settings/preferredLanguageKey';
import type { CreateWorkspaceWithFoldersParams } from './createWorkspaceWithFolders';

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
vi.mock('../../../features/workflows/workflows', async () =>
  (await import('../../storyHarness')).workflowsModuleMock(),
);
vi.mock('../../../features/worktree/worktree', async () =>
  (await import('../../storyHarness')).worktreeModuleMock(),
);

const ACME = brandId<WorkspaceId>({ value: 'workspace-acme' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'workspace-northwind' });
const NOTIFY = brandId<ProjectId>({ value: 'project-notify-relay' });
const LEDGER = brandId<ProjectId>({ value: 'project-ledger-core' });

const northwind = buildStoryWorkspace({ id: NORTHWIND, name: 'Northwind', slug: 'northwind' });

let useAppStore: StoryStore;

type CountRow = { readonly count: number };

type CountParams = {
  readonly sql: string;
  readonly params?: ReadonlyArray<unknown>;
};

const countOf = async ({ sql, params = [] }: CountParams): Promise<number> =>
  (await rowsOf<CountRow>({ sql, params }))[0]?.count ?? 0;

type CommandFailureParams = {
  readonly kind: string;
  readonly message: string;
};

const commandFailure = ({ kind, message }: CommandFailureParams): Error =>
  Object.assign(new Error(message), { kind });

type FirstCommitArgs = {
  readonly args: { readonly path: string; readonly include: ReadonlyArray<string> };
};

type PrepareArgs = {
  readonly args: { readonly folderPath: string; readonly folderId?: string };
};

const onlineProbe = ({ path }: { readonly path: string }): FolderGitProbe => ({
  path,
  state: 'tracked',
  rootPath: path,
  branch: 'main',
  commitCount: 12,
  remoteUrl: 'https://example.com/acme/web.git',
  hasRemoteBranch: true,
});

const readyStatus = ({ args }: PrepareArgs) => ({
  folderPath: args.folderPath,
  isReady: true,
  isTurnOpen: false,
  fileCount: 12,
  keptBytes: 4096,
  skipped: [],
  method: 'clone',
});

const acmeRows = () =>
  countOf({ sql: 'SELECT COUNT(*) AS count FROM workspaces WHERE id = ?', params: [ACME] });

const storedValuesOf = () =>
  rowsOf<{ readonly key: string; readonly value: string }>({
    sql: `SELECT key, value FROM project_values
      WHERE project_id IN (SELECT id FROM projects WHERE workspace_id = ?) ORDER BY key`,
    params: [ACME],
  });

type StoredModeParams = {
  readonly workspaceId: WorkspaceId;
};

const storedModeOf = async ({ workspaceId }: StoredModeParams): Promise<string | undefined> =>
  (
    await rowsOf<{ readonly default_permission_mode: string }>({
      sql: 'SELECT default_permission_mode FROM workspaces WHERE id = ?',
      params: [workspaceId],
    })
  )[0]?.default_permission_mode;

const seedNorthwind = async () => {
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace: northwind });
  for (const [id, name] of [
    [NOTIFY, 'notify-relay'],
    [LEDGER, 'ledger-core'],
  ] as const) {
    await insertProject({
      db,
      project: buildStoryProject({
        id,
        workspaceId: NORTHWIND,
        name,
        rootPath: `/Users/me/Code/northwind/${name}`,
      }),
    });
  }
  await db.execute(
    "INSERT INTO sessions (id, workspace_id, goal, state_kind, active_project_id, created_at, updated_at) VALUES ('session-relay', ?, 'Retry the relay', 'idle', ?, 1, 1)",
    [NORTHWIND, NOTIFY],
  );
  useAppStore.setState({ workspaces: [northwind] });
  return db;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ folder_git_probe: onlineProbe });
  await seedNorthwind();
});

describe('createWorkspaceWithFolders', () => {
  it('writes the workspace and its folders once, with the default branch, then shows them', async () => {
    stubStoryInvoke({
      file_versions_folder_prepare: readyStatus,
      folder_git_probe: onlineProbe,
    });
    const created = await useAppStore.getState().createWorkspaceWithFolders({
      workspaceId: ACME,
      name: 'Acme web',
      folders: [
        { kind: 'repository', rootPath: '/Users/me/Code/acme-web', defaultBranch: 'trunk' },
        { kind: 'plain', rootPath: '/Users/me/Code/design-notes' },
      ],
      moves: [],
    });

    const rows = await rowsOf<{
      readonly name: string;
      readonly kind: string;
      readonly base_branch: string | null;
    }>({
      sql: 'SELECT name, kind, base_branch FROM projects WHERE workspace_id = ? ORDER BY name',
      params: [ACME],
    });
    expect(rows).toEqual([
      { name: 'acme-web', kind: 'repo', base_branch: 'trunk' },
      { name: 'design-notes', kind: 'folder', base_branch: null },
    ]);
    expect(created.workspace.name).toBe('Acme web');
    expect(useAppStore.getState().workspaces.map((workspace) => workspace.id)).toContain(ACME);
    expect(
      useAppStore.getState().projects.filter((project) => project.workspaceId === ACME),
    ).toHaveLength(2);
  });

  it('starts with the profile, length and language of the workspace used last, never its instructions', async () => {
    stubStoryInvoke({
      file_versions_folder_prepare: readyStatus,
      folder_git_probe: onlineProbe,
    });
    useAppStore.setState({ workspaces: [northwind] });
    const store = useAppStore.getState();
    await store.updateWorkspaceProfile({
      workspaceId: NORTHWIND,
      profile: {
        roles: ['Tech Lead'],
        aboutWork: 'Leads payments',
        workingRules: 'Run the ledger checks',
        explainMore: ['Rust'],
      },
    });
    await store.patchWorkspaceOverrides({
      workspaceId: NORTHWIND,
      patch: { defaultVerbosity: 'brief' },
    });
    await store.saveWorkspaceValue({
      workspaceId: NORTHWIND,
      key: PREFERRED_LANGUAGE_KEY,
      value: 'it',
    });

    await store.createWorkspaceWithFolders({
      workspaceId: ACME,
      name: 'Acme web',
      folders: [{ kind: 'plain', rootPath: '/Users/me/Code/design-notes' }],
      moves: [],
    });

    const made = await getWorkspaceById({ db: storySqlite(), id: ACME });
    expect(made?.profile).toEqual({
      roles: ['Tech Lead'],
      aboutWork: 'Leads payments',
      workingRules: null,
      explainMore: ['Rust'],
    });
    expect(useAppStore.getState().workspaceOverrides[ACME]?.defaultVerbosity).toBe('brief');
    expect(useAppStore.getState().workspaceValues[ACME]?.[PREFERRED_LANGUAGE_KEY]).toBe('it');
  });

  it('stores Full access when no permission is picked', async () => {
    const created = await useAppStore.getState().createWorkspaceWithFolders({
      workspaceId: ACME,
      name: 'Acme web',
      folders: [{ kind: 'repository', rootPath: '/Users/me/Code/acme-web', defaultBranch: 'main' }],
      moves: [],
    });

    expect(created.workspace.defaultPermissionMode).toBe('bypassPermissions');
    expect(await storedModeOf({ workspaceId: ACME })).toBe('bypassPermissions');
  });

  it('stores the picked permission, and a new pick on a retry that finds the workspace made', async () => {
    const request = {
      workspaceId: ACME,
      name: 'Acme web',
      folders: [{ kind: 'repository', rootPath: '/Users/me/Code/acme-web', defaultBranch: 'main' }],
      moves: [],
      defaultPermissionMode: 'default',
    } satisfies CreateWorkspaceWithFoldersParams;
    const created = await useAppStore.getState().createWorkspaceWithFolders(request);

    expect(created.workspace.defaultPermissionMode).toBe('default');
    expect(await storedModeOf({ workspaceId: ACME })).toBe('default');

    const retried = await useAppStore
      .getState()
      .createWorkspaceWithFolders({ ...request, defaultPermissionMode: 'plan' });

    expect(retried.workspace.defaultPermissionMode).toBe('plan');
    expect(await storedModeOf({ workspaceId: ACME })).toBe('plan');
    expect(
      useAppStore.getState().workspaces.find((workspace) => workspace.id === ACME)
        ?.defaultPermissionMode,
    ).toBe('plan');
  });

  it('leaves the permission of a workspace alone when it only gains a folder', async () => {
    const { createWorkspaceWithFolders, setWorkspacePermissionDefault } = useAppStore.getState();
    await setWorkspacePermissionDefault({ workspaceId: NORTHWIND, mode: 'plan' });
    await createWorkspaceWithFolders({
      workspaceId: NORTHWIND,
      name: 'Northwind',
      folders: [{ kind: 'repository', rootPath: '/Users/me/Code/acme-web', defaultBranch: 'main' }],
      moves: [],
    });

    expect(await storedModeOf({ workspaceId: NORTHWIND })).toBe('plan');
  });

  it('starts the first copy of a plain folder after Create, never of a repository', async () => {
    const prepared: string[] = [];
    stubStoryInvoke({
      folder_git_probe: onlineProbe,
      file_versions_folder_prepare: (params: PrepareArgs) => {
        prepared.push(params.args.folderPath);
        return readyStatus(params);
      },
    });

    const created = await useAppStore.getState().createWorkspaceWithFolders({
      workspaceId: ACME,
      name: 'Acme notes',
      folders: [
        { kind: 'plain', rootPath: '/Users/me/Documents/acme-notes', purpose: 'documents' },
        { kind: 'repository', rootPath: '/Users/me/Code/acme-web', defaultBranch: 'main' },
      ],
      moves: [],
    });

    const notes = created.projects.find((project) => project.kind === 'folder');
    await vi.waitFor(() =>
      expect(
        notes === undefined ? null : useAppStore.getState().folderVersionsStatus[notes.id],
      ).toMatchObject({ kind: 'ready' }),
    );
    expect(prepared).toEqual(['/Users/me/Documents/acme-notes']);
  });

  it('keeps the workspace when the first copy fails and marks the folder to retry', async () => {
    stubStoryInvoke({
      file_versions_folder_prepare: () => {
        throw commandFailure({ kind: 'io', message: 'disk full' });
      },
    });

    const created = await useAppStore.getState().createWorkspaceWithFolders({
      workspaceId: ACME,
      name: 'Acme notes',
      folders: [
        { kind: 'plain', rootPath: '/Users/me/Documents/acme-notes', purpose: 'documents' },
      ],
      moves: [],
    });

    const notes = created.projects[0];
    await vi.waitFor(() =>
      expect(
        notes === undefined ? null : useAppStore.getState().folderVersionsStatus[notes.id],
      ).toMatchObject({ kind: 'failed' }),
    );
    expect(await acmeRows()).toBe(1);
  });

  it('forgets the first copy when the plain folder is removed, after the removal', async () => {
    const forgotten: string[] = [];
    stubStoryInvoke({
      file_versions_folder_prepare: readyStatus,
      file_versions_folder_forget: ({ args }: PrepareArgs) => {
        forgotten.push(args.folderPath);
      },
    });
    const created = await useAppStore.getState().createWorkspaceWithFolders({
      workspaceId: ACME,
      name: 'Acme notes',
      folders: [
        { kind: 'plain', rootPath: '/Users/me/Documents/acme-notes', purpose: 'documents' },
      ],
      moves: [],
    });
    const notes = created.projects[0];
    if (notes === undefined) {
      throw new Error('expected the acme-notes folder');
    }
    await vi.waitFor(() =>
      expect(useAppStore.getState().folderVersionsStatus[notes.id]).toMatchObject({
        kind: 'ready',
      }),
    );

    await useAppStore.getState().removeProject({ projectId: notes.id });

    expect(forgotten).toEqual(['/Users/me/Documents/acme-notes']);
    expect(useAppStore.getState().folderVersionsStatus[notes.id]).toBeUndefined();
    expect(useAppStore.getState().projects.some((project) => project.id === notes.id)).toBe(false);
  });

  it('leaves no workspace when a folder insert fails, and Retry creates it once', async () => {
    const params: CreateWorkspaceWithFoldersParams = {
      workspaceId: ACME,
      name: 'Acme web',
      folders: [
        { kind: 'repository', rootPath: '/Users/me/Code/acme-web', defaultBranch: 'main' },
        { kind: 'repository', rootPath: '/Users/me/Code/acme-api', defaultBranch: 'main' },
      ],
      moves: [],
    };
    injectDbFault({ match: /INSERT INTO projects/, skip: 1, message: 'disk I/O error' });

    await expect(useAppStore.getState().createWorkspaceWithFolders(params)).rejects.toThrow();

    expect(await acmeRows()).toBe(0);
    expect(useAppStore.getState().workspaces.map((workspace) => workspace.id)).not.toContain(ACME);

    await useAppStore.getState().createWorkspaceWithFolders(params);

    expect(await acmeRows()).toBe(1);
    expect(
      await countOf({
        sql: 'SELECT COUNT(*) AS count FROM projects WHERE workspace_id = ?',
        params: [ACME],
      }),
    ).toBe(2);
  });

  it('makes the first commit before any database write, and a git failure writes nothing', async () => {
    const seen: number[] = [];
    const included: Array<ReadonlyArray<string>> = [];
    stubStoryInvoke({
      file_versions_folder_prepare: readyStatus,
      folder_git_make_first_commit: async ({ args }: FirstCommitArgs) => {
        seen.push(await acmeRows());
        included.push(args.include);
        return { rootPath: args.path, branch: 'main', commit: 'a1b2c3d', files: 214 };
      },
    });

    await useAppStore.getState().createWorkspaceWithFolders({
      workspaceId: ACME,
      name: 'Acme web',
      folders: [{ kind: 'git-init', rootPath: '/Users/me/Code/acme-web' }],
      moves: [],
    });

    expect(seen).toEqual([0]);
    expect(included).toEqual([[]]);
    expect(await acmeRows()).toBe(1);
    const project = useAppStore.getState().projects.find((entry) => entry.workspaceId === ACME);
    expect(project?.kind).toBe('folder');
    expect(await storedValuesOf()).toEqual([
      { key: 'folder.git', value: 'in-place' },
      { key: 'folder.purpose', value: 'code' },
    ]);
  });

  it("shows git's own message and writes nothing when git init fails", async () => {
    stubStoryInvoke({
      folder_git_make_first_commit: () => {
        throw commandFailure({ kind: 'git', message: 'git failed: fatal: cannot write to .git' });
      },
    });

    await expect(
      useAppStore.getState().createWorkspaceWithFolders({
        workspaceId: ACME,
        name: 'Acme web',
        folders: [{ kind: 'git-init', rootPath: '/Users/me/Code/acme-web' }],
        moves: [],
      }),
    ).rejects.toThrow('fatal: cannot write to .git');
    expect(await acmeRows()).toBe(0);
  });

  it('a new project is a folder without git', async () => {
    const rootPath = '/Users/me/Code/cascadia';
    stubStoryInvoke({
      project_folder_create: { rootPath },
      file_versions_folder_prepare: readyStatus,
    });

    const created = await useAppStore.getState().createWorkspaceWithFolders({
      workspaceId: ACME,
      name: 'Cascadia',
      folders: [{ kind: 'scratch', parentPath: '/Users/me/Code', name: ' cascadia ' }],
      moves: [],
    });

    const project = created.projects[0];
    expect(project).toMatchObject({ kind: 'folder', rootPath, baseBranch: null });
    expect(await storedValuesOf()).toEqual([{ key: 'folder.purpose', value: 'code' }]);
    expect(useAppStore.getState().bootstrapPhase).toEqual({});
    expect(await rowsOf({ sql: "SELECT key FROM settings WHERE key LIKE 'bootstrap.%'" })).toEqual(
      [],
    );
  });

  it('a failed write removes only an empty folder', async () => {
    const rootPath = '/Users/me/Code/cascadia';
    const removed: string[] = [];
    let isThere = false;
    stubStoryInvoke({
      project_folder_create: () => {
        if (isThere) {
          throw commandFailure({ kind: 'already_exists', message: `${rootPath} already exists` });
        }
        isThere = true;
        return { rootPath };
      },
      project_folder_remove_empty: ({ path }: { readonly path: string }) => {
        removed.push(path);
        isThere = false;
        return null;
      },
      folder_git_probe: onlineProbe,
      file_versions_folder_prepare: readyStatus,
    });
    const params: CreateWorkspaceWithFoldersParams = {
      workspaceId: ACME,
      name: 'Cascadia',
      folders: [
        { kind: 'scratch', parentPath: '/Users/me/Code', name: 'cascadia' },
        { kind: 'repository', rootPath: '/Users/me/Code/acme-web', defaultBranch: 'main' },
      ],
      moves: [],
    };
    injectDbFault({ match: /INSERT INTO workspaces/, message: 'database is locked' });

    await expect(useAppStore.getState().createWorkspaceWithFolders(params)).rejects.toThrow();
    expect(removed).toEqual([rootPath]);
    expect(await acmeRows()).toBe(0);

    await useAppStore.getState().createWorkspaceWithFolders(params);
    expect(removed).toEqual([rootPath]);
    expect(await acmeRows()).toBe(1);

    await expect(
      useAppStore.getState().createWorkspaceWithFolders({
        ...params,
        workspaceId: brandId<WorkspaceId>({ value: 'workspace-second' }),
        folders: params.folders.slice(0, 1),
      }),
    ).rejects.toThrow('cascadia already exists in /Users/me/Code. Pick another name.');
    expect(removed).toEqual([rootPath]);
  });

  it('moves the folder and its sessions here after the workspace exists', async () => {
    const created = await useAppStore.getState().createWorkspaceWithFolders({
      workspaceId: ACME,
      name: 'Acme web',
      folders: [{ kind: 'repository', rootPath: '/Users/me/Code/acme-web', defaultBranch: 'main' }],
      moves: [{ projectId: NOTIFY, fromWorkspaceId: NORTHWIND }],
    });

    const moved = await rowsOf<{ readonly workspace_id: string }>({
      sql: "SELECT workspace_id FROM sessions WHERE id = 'session-relay'",
    });
    expect(moved).toEqual([{ workspace_id: ACME }]);
    expect(created.movedSessionCount).toBe(1);
    expect(
      useAppStore.getState().projects.find((project) => project.id === NOTIFY)?.workspaceId,
    ).toBe(ACME);
  });

  it('refuses to move a folder while its agents run, and creates nothing', async () => {
    await storySqlite().execute(
      "INSERT INTO agents (id, session_id, ordinal, name, status) VALUES ('agent-relay', 'session-relay', 0, 'Implementer', 'running')",
    );

    await expect(
      useAppStore.getState().createWorkspaceWithFolders({
        workspaceId: ACME,
        name: 'Acme web',
        folders: [
          { kind: 'repository', rootPath: '/Users/me/Code/acme-web', defaultBranch: 'main' },
        ],
        moves: [{ projectId: NOTIFY, fromWorkspaceId: NORTHWIND }],
      }),
    ).rejects.toThrow('notify-relay was not moved: 1 agent is running in Northwind');
    expect(await acmeRows()).toBe(0);
  });

  it('refuses a folder another workspace holds before touching the disk', async () => {
    const initCalls: string[] = [];
    stubStoryInvoke({
      repo_init: ({ path }: { readonly path: string }) => {
        initCalls.push(path);
        return { rootPath: path, remoteUrl: '', branch: 'main' };
      },
    });

    await expect(
      useAppStore.getState().createWorkspaceWithFolders({
        workspaceId: ACME,
        name: 'Acme web',
        folders: [
          { kind: 'git-init', rootPath: '/Users/me/Code/acme-web' },
          { kind: 'plain', rootPath: '/Users/me/Code/northwind/ledger-core' },
        ],
        moves: [],
      }),
    ).rejects.toThrow('ledger-core is already in Northwind');
    expect(initCalls).toEqual([]);
    expect(await acmeRows()).toBe(0);
  });
});
