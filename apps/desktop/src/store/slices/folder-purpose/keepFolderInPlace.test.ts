import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject, insertWorkspace } from '@goodboy/db';
import { brandId, type Project, type ProjectId, type WorkspaceId } from '@goodboy/types';
import {
  buildStoryProject,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  STORE_IMPORT_TIMEOUT_MS,
  storySqlite,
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
const HARBORLINE = brandId<ProjectId>({ value: 'project-harborline' });
const ROOT = '/work/harborline';

let useAppStore: StoryStore;

type SeedParams = {
  readonly kind: Project['kind'];
};

const seed = async ({ kind }: SeedParams): Promise<void> => {
  const db = await openStorySqlite();
  const workspace = buildStoryWorkspace({ id: ACME, name: 'Acme', slug: 'acme' });
  const project = buildStoryProject({
    id: HARBORLINE,
    workspaceId: ACME,
    name: 'harborline',
    rootPath: ROOT,
    kind,
  });
  await insertWorkspace({ db, workspace });
  await insertProject({ db, project });
  useAppStore.setState({ workspaces: [workspace], projects: [project] });
};

type StoredPlace = {
  readonly kind: string;
  readonly root_path: string;
  readonly remote_url: string | null;
  readonly git: string | null;
};

const storedPlace = async (): Promise<StoredPlace | undefined> =>
  (
    await rowsOf<StoredPlace>({
      sql: `SELECT kind, root_path, remote_url,
        (SELECT value FROM project_values WHERE project_id = projects.id AND key = 'folder.git') AS git
        FROM projects WHERE id = ?`,
      params: [HARBORLINE],
    })
  )[0];

const kindInStore = (): string | undefined =>
  useAppStore.getState().projects.find((project) => project.id === HARBORLINE)?.kind;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

afterEach(() => {
  vi.restoreAllMocks();
});

const openABranch = async (): Promise<void> => {
  const db = storySqlite();
  await db.execute(
    "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES ('session-boats', ?, 'Boats', 'idle', 1, 1)",
    [ACME],
  );
  await db.execute(
    `INSERT INTO session_worktrees (id, session_id, project_id, mount_name, worktree_path, branch, created_at, updated_at)
     VALUES ('mount-boats', 'session-boats', ?, 'harborline', '/wt/harborline', 'ak/boats', 1, 1)`,
    [HARBORLINE],
  );
};

beforeEach(async () => {
  await resetStoryStore();
  await seed({ kind: 'repo' });
});

describe('keepFolderInPlace', () => {
  it('refused with a mount row from another window', async () => {
    await openABranch();

    await expect(
      useAppStore.getState().keepFolderInPlace({ projectId: HARBORLINE }),
    ).rejects.toThrow('harborline has a branch open in a session.');

    expect(kindInStore()).toBe('repo');
    expect(await storedPlace()).toMatchObject({ kind: 'repo', git: null });
  });

  it('brings a repository back to its folder and starts its first copy', async () => {
    const prepareFolderVersions = vi.fn(async () => undefined);
    useAppStore.setState({ prepareFolderVersions });

    await useAppStore.getState().keepFolderInPlace({ projectId: HARBORLINE });

    expect(kindInStore()).toBe('folder');
    expect(await storedPlace()).toMatchObject({ kind: 'folder', git: 'in-place' });
    expect(useAppStore.getState().folderPurpose[HARBORLINE]).toBe('code');
    expect(prepareFolderVersions).toHaveBeenCalledWith({
      folder: expect.objectContaining({ id: HARBORLINE, kind: 'folder' }),
    });
  });
});
