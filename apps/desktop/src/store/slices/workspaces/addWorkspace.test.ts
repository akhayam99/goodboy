import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FolderGitProbe, WorkspaceId } from '@goodboy/types';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';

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

let useAppStore: StoryStore;

type RepoAtParams = {
  readonly path: string;
};

const repoAt = ({ path }: RepoAtParams) => ({
  isRepo: true,
  rootPath: path,
  resolvedPath: path,
  defaultBranch: 'main',
  error: null,
  errorKind: null,
});

const onlineProbe = ({ path }: { readonly path: string }): FolderGitProbe => ({
  path,
  state: 'tracked',
  rootPath: path,
  branch: 'main',
  commitCount: 12,
  remoteUrl: 'https://example.com/acme/web.git',
  hasRemoteBranch: true,
});

type StoredModesParams = {
  readonly workspaceId: WorkspaceId;
};

const storedModes = async ({ workspaceId }: StoredModesParams): Promise<ReadonlyArray<string>> => {
  const rows = await rowsOf<{ readonly default_permission_mode: string }>({
    sql: 'SELECT default_permission_mode FROM workspaces WHERE id = ?',
    params: [workspaceId],
  });
  return rows.map((row) => row.default_permission_mode);
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({
    validate_git_repo: ({ path }: RepoAtParams) => repoAt({ path }),
    repo_identity: { rootCommits: [], remoteUrl: null },
    folder_git_probe: onlineProbe,
  });
});

describe('addWorkspace names the workspace after the picked folder', () => {
  it('humanizes the folder for the workspace and keeps the folder name on disk', async () => {
    const workspace = await useAppStore
      .getState()
      .addWorkspace({ rootPath: '/Users/me/Developer/acme-web' });

    const folders = await rowsOf<{ readonly name: string }>({
      sql: 'SELECT name FROM projects WHERE workspace_id = ?',
      params: [workspace.id],
    });
    expect(workspace.name).toBe('Acme web');
    expect(folders).toEqual([{ name: 'acme-web' }]);
  });

  it('keeps a name the person typed', async () => {
    const workspace = await useAppStore
      .getState()
      .addWorkspace({ rootPath: '/Users/me/Code/ledger_core', name: ' Harborline ' });

    expect(workspace.name).toBe('Harborline');
    expect(useAppStore.getState().projects.map((project) => project.name)).toEqual(['ledger_core']);
  });

  it('writes the Full access default for a new workspace instead of leaning on the fallback', async () => {
    const workspace = await useAppStore
      .getState()
      .addWorkspace({ rootPath: '/Users/me/Code/payments-api' });

    const rows = await rowsOf<{ readonly default_permission_mode: string }>({
      sql: 'SELECT default_permission_mode FROM workspaces WHERE id = ?',
      params: [workspace.id],
    });
    expect(workspace.defaultPermissionMode).toBe('bypassPermissions');
    expect(rows).toEqual([{ default_permission_mode: 'bypassPermissions' }]);
  });

  it('stores the permission picked for a new workspace, and keeps it on a reconnect', async () => {
    const rootPath = '/Users/me/Code/payments-api';
    const workspace = await useAppStore
      .getState()
      .addWorkspace({ rootPath, defaultPermissionMode: 'default' });

    expect(workspace.defaultPermissionMode).toBe('default');
    expect(await storedModes({ workspaceId: workspace.id })).toEqual(['default']);

    await useAppStore.getState().disconnectWorkspace(workspace.id);
    const reconnected = await useAppStore
      .getState()
      .addWorkspace({ rootPath, defaultPermissionMode: 'bypassPermissions' });

    expect(reconnected.id).toBe(workspace.id);
    expect(reconnected.defaultPermissionMode).toBe('default');
    expect(await storedModes({ workspaceId: workspace.id })).toEqual(['default']);
  });
});

describe('addWorkspace picks the place of a repository', () => {
  const rootPath = '/Users/me/Code/ledger-core';

  it('keeps a local repository in its folder and an online one on branches', async () => {
    stubStoryInvoke({
      validate_git_repo: ({ path }: RepoAtParams) => repoAt({ path }),
      repo_identity: { rootCommits: ['a1b2c3d'], remoteUrl: null },
      folder_git_probe: { ...onlineProbe({ path: rootPath }), hasRemoteBranch: false },
      file_versions_folder_prepare: { isReady: true },
    });
    const local = await useAppStore.getState().addWorkspace({ rootPath });

    const project = useAppStore.getState().projects.find((entry) => entry.workspaceId === local.id);
    if (project === undefined) {
      throw new Error('expected the ledger-core project');
    }
    expect(project.kind).toBe('folder');
    expect(useAppStore.getState().folderGitChoice[project.id]).toBe('in-place');
    expect(
      await rowsOf({
        sql: 'SELECT key, value FROM project_values WHERE project_id = ? ORDER BY key',
        params: [project.id],
      }),
    ).toEqual([
      { key: 'folder.git', value: 'in-place' },
      { key: 'folder.purpose', value: 'code' },
    ]);
  });

  it('adds nothing when git cannot be read', async () => {
    stubStoryInvoke({
      validate_git_repo: ({ path }: RepoAtParams) => repoAt({ path }),
      repo_identity: { rootCommits: [], remoteUrl: null },
      folder_git_probe: () => {
        throw new Error('git could not read this folder');
      },
    });

    await expect(useAppStore.getState().addWorkspace({ rootPath })).rejects.toThrow(
      'git could not read this folder',
    );

    expect(await rowsOf({ sql: 'SELECT id FROM projects' })).toEqual([]);
    expect(useAppStore.getState().workspaces).toEqual([]);
  });
});

describe('createWorkspace', () => {
  it('stores Full access when nothing is picked, and the picked permission otherwise', async () => {
    const { createWorkspace } = useAppStore.getState();
    const plain = await createWorkspace({ name: 'Harborline' });
    const picked = await createWorkspace({ name: 'Northwind', defaultPermissionMode: 'plan' });

    expect(await storedModes({ workspaceId: plain.id })).toEqual(['bypassPermissions']);
    expect(await storedModes({ workspaceId: picked.id })).toEqual(['plan']);
    expect(picked.defaultPermissionMode).toBe('plan');
  });
});
