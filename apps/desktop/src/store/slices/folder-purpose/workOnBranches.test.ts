import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject, insertWorkspace, setProjectValue } from '@goodboy/db';
import {
  brandId,
  type FolderGitProbe,
  type GitDistance,
  type Project,
  type ProjectId,
  type WorkspaceGitStatus,
  type WorkspaceId,
} from '@goodboy/types';
import { answerFolderLease } from '../../../test/answerFolderLease';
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

type GitParams = {
  readonly isOnline?: boolean;
  readonly changed?: number;
  readonly distance?: GitDistance;
};

const ADDRESS = 'https://example.com/acme/harborline.git';

const answerGit = ({
  isOnline = false,
  changed = 0,
  distance = { kind: 'known', ahead: 0, behind: 0 },
}: GitParams): void => {
  const probe: FolderGitProbe = {
    path: ROOT,
    state: 'tracked',
    rootPath: ROOT,
    branch: 'main',
    commitCount: 3,
    remoteUrl: isOnline ? ADDRESS : null,
    hasRemoteBranch: isOnline,
  };
  const status: WorkspaceGitStatus = {
    state: 'ready',
    branch: 'main',
    headSubject: 'Initial commit',
    upstreamDistance: distance,
    workingTree: {
      kind: 'known',
      staged: 0,
      unstaged: changed,
      untracked: 0,
      unmerged: 0,
      changed,
    },
    upstream: isOnline ? 'origin/main' : null,
    inProgress: null,
  };
  stubStoryInvoke({ folder_git_probe: probe, project_git_status: status });
};

const work = () => useAppStore.getState().workOnBranches({ projectId: HARBORLINE });

beforeEach(async () => {
  await resetStoryStore();
  await answerFolderLease();
  await seed({ kind: 'folder' });
  await setProjectValue({
    db: storySqlite(),
    projectId: HARBORLINE,
    key: 'folder.git',
    value: 'in-place',
  });
});

describe('workOnBranches', () => {
  it('3 files stop it', async () => {
    answerGit({ changed: 3 });
    await expect(work()).rejects.toThrow('3 files are not committed.');

    answerGit({ changed: 1 });
    await expect(work()).rejects.toThrow('1 file is not committed.');

    expect(kindInStore()).toBe('folder');
    expect(await storedPlace()).toMatchObject({ kind: 'folder', git: 'in-place' });
  });

  it('unpushed counts only when online', async () => {
    answerGit({ isOnline: true, distance: { kind: 'known', ahead: 2, behind: 0 } });
    await expect(work()).rejects.toThrow('2 commits are only on this computer.');
    answerGit({ isOnline: true, distance: { kind: 'known', ahead: 1, behind: 0 } });
    await expect(work()).rejects.toThrow('1 commit is only on this computer.');
    answerGit({ isOnline: true, distance: { kind: 'unknown', reason: 'no-upstream' } });
    await expect(work()).rejects.toThrow('main is only on this computer.');

    answerGit({ distance: { kind: 'unknown', reason: 'no-upstream' } });
    await work();

    expect(kindInStore()).toBe('repo');
    expect(await storedPlace()).toMatchObject({ kind: 'repo', git: null });
    expect(useAppStore.getState().folderGitChoice[HARBORLINE]).toBeUndefined();
  });

  it('keeps the address of a repository that is online', async () => {
    answerGit({ isOnline: true });

    await work();

    expect(await storedPlace()).toMatchObject({ kind: 'repo', remote_url: ADDRESS });
  });

  it('stays a folder when the write fails, and the button works again', async () => {
    answerGit({});
    injectDbFault({ match: /UPDATE projects SET kind/, message: 'disk full' });
    await expect(work()).rejects.toThrow();
    expect(kindInStore()).toBe('folder');
    expect(await storedPlace()).toMatchObject({ kind: 'folder', git: 'in-place' });

    await work();
    expect(kindInStore()).toBe('repo');
  });

  it('names the session that writes in the folder', async () => {
    await answerFolderLease({ busyWith: 'Tighten the intro' });

    await expect(work()).rejects.toThrow(
      'Tighten the intro is writing in harborline. Work on branches once that turn ends.',
    );
  });
});
