import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertWorkspace } from '@goodboy/db';
import { brandId, type FolderGitProbe, type Project, type WorkspaceId } from '@goodboy/types';
import {
  buildStoryWorkspace,
  importStore,
  injectDbFault,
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

const ACME = brandId<WorkspaceId>({ value: 'workspace-acme' });

let useAppStore: StoryStore;

type PathParams = {
  readonly path: string;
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

const repoAt = ({ path }: PathParams) => ({
  isRepo: !path.endsWith('notes'),
  rootPath: path.endsWith('notes') ? null : path,
  resolvedPath: path,
  defaultBranch: 'main',
  error: null,
  errorKind: null,
});

const prepareFolderVersions = vi.fn(async () => undefined);

type LinkParams = {
  readonly rootPath: string;
};

const link = async ({ rootPath }: LinkParams): Promise<Project> => {
  const result = await useAppStore.getState().addProject({ workspaceId: ACME, rootPath });
  if (result.kind !== 'linked') {
    throw new Error('expected linked result');
  }
  return result.project;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  prepareFolderVersions.mockClear();
  const workspace = buildStoryWorkspace({ id: ACME, name: 'Acme', slug: 'acme' });
  await insertWorkspace({ db: await openStorySqlite(), workspace });
  useAppStore.setState({ workspaces: [workspace], prepareFolderVersions });
  stubStoryInvoke({
    validate_git_repo: repoAt,
    repo_identity: { rootCommits: [], remoteUrl: null },
    folder_git_probe: ({ path }: PathParams) => ({
      ...onlineProbe({ path }),
      hasRemoteBranch: !path.endsWith('local'),
    }),
  });
});

describe('addProject', () => {
  it('links every selected online repository on branches', async () => {
    const result = await useAppStore.getState().addProjects({
      workspaceId: ACME,
      rootPaths: ['/repos/ledger-core', '/repos/notify-relay'],
    });

    expect(result.linked.map(({ rootPath, kind }) => `${rootPath} ${kind}`)).toEqual([
      '/repos/ledger-core repo',
      '/repos/notify-relay repo',
    ]);
    expect(result.conflicts).toEqual([]);
    expect(prepareFolderVersions).not.toHaveBeenCalled();
  });

  it('links a plain folder and starts its first copy', async () => {
    const project = await link({ rootPath: '/repos/harborline-notes' });

    expect(project.kind).toBe('folder');
    expect(useAppStore.getState().folderGitChoice[project.id]).toBeUndefined();
    expect(prepareFolderVersions).toHaveBeenCalledWith({ folder: project });
  });

  it('keeps a repository that is not online in its folder, written in one go', async () => {
    injectDbFault({ match: /project_values/, message: 'disk full' });
    await expect(link({ rootPath: '/repos/harborline-local' })).rejects.toThrow();
    expect(await rowsOf({ sql: 'SELECT id FROM projects' })).toEqual([]);

    const project = await link({ rootPath: '/repos/harborline-local' });

    expect(project.kind).toBe('folder');
    expect(useAppStore.getState().folderGitChoice[project.id]).toBe('in-place');
    expect(useAppStore.getState().folderPurpose[project.id]).toBe('code');
    expect(prepareFolderVersions).toHaveBeenCalledWith({ folder: project });
  });
});
