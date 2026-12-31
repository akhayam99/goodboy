import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject, insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type FirstCommit,
  type FirstCommitPlan,
  type Project,
  type ProjectId,
  type WorkspaceGitStatus,
  type WorkspaceId,
} from '@goodboy/types';
import { firstCommitCount } from '../../../features/workspace/first-commit/firstCommitCount';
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
  storySpies,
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

const FIRST_COMMIT: FirstCommit = {
  rootPath: ROOT,
  branch: 'main',
  commit: 'a1b2c3d',
  files: 215,
};

const UNBORN: WorkspaceGitStatus = {
  state: 'unborn',
  branch: 'main',
  headSubject: null,
  upstreamDistance: { kind: 'unknown', reason: 'no-upstream' },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  upstream: null,
  inProgress: null,
};

type TrackParams = {
  readonly include?: ReadonlyArray<string>;
};

const track = ({ include = [] }: TrackParams = {}) =>
  useAppStore.getState().trackFolderWithGit({ projectId: HARBORLINE, include });

const invoked = (command: string): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls
    .filter(([name]) => String(name) === command)
    .map(([, args]) => args);

beforeEach(async () => {
  await resetStoryStore();
  await answerFolderLease();
  await seed({ kind: 'folder' });
});

describe('trackFolderWithGit', () => {
  it('the kind stays folder', async () => {
    stubStoryInvoke({ folder_git_make_first_commit: FIRST_COMMIT });

    const commit = await track({ include: ['node_modules/'] });

    expect(commit.files).toBe(215);
    expect(kindInStore()).toBe('folder');
    expect(useAppStore.getState().folderGitChoice[HARBORLINE]).toBe('in-place');
    expect(await storedPlace()).toMatchObject({ kind: 'folder', git: 'in-place' });
    expect(invoked('folder_git_make_first_commit')).toEqual([
      { args: { path: ROOT, include: ['node_modules/'] } },
    ]);
  });

  it('off when only a nested project is there', () => {
    const plan: FirstCommitPlan = {
      rootPath: ROOT,
      start: 'no_git',
      branch: 'main',
      author: { name: 'Dana Reyes', email: 'dana@example.com', isFallback: false },
      entries: [
        {
          key: '.gitignore',
          kind: 'included',
          files: 1,
          sample: ['.gitignore'],
          isLeftOut: false,
          canToggle: false,
          isChanged: false,
          ignore: [],
        },
        {
          key: 'app/',
          kind: 'repository',
          files: 40,
          sample: ['app/'],
          isLeftOut: true,
          canToggle: false,
          isChanged: false,
          ignore: ['app/'],
        },
      ],
      hasIgnoreFile: false,
      secretsInHistory: [],
      nested: ['app'],
    };

    expect(firstCommitCount({ plan, included: [] })).toBe(0);
  });

  it('names the session that writes in the folder and commits nothing', async () => {
    await answerFolderLease({ busyWith: 'Tighten the intro' });

    await expect(track()).rejects.toThrow(
      'Tighten the intro is writing in harborline. Track it with git once that turn ends.',
    );

    expect(invoked('folder_git_make_first_commit')).toEqual([]);
  });

  it('retries after a failure and tracks the folder', async () => {
    stubStoryInvoke({
      folder_git_make_first_commit: () => {
        throw new Error('git failed: index.lock exists');
      },
    });
    await expect(track()).rejects.toThrow('index.lock');
    expect(useAppStore.getState().folderGitChoice[HARBORLINE]).toBeUndefined();

    stubStoryInvoke({ folder_git_make_first_commit: FIRST_COMMIT });
    await track();

    expect(useAppStore.getState().folderGitChoice[HARBORLINE]).toBe('in-place');
  });

  it('says so, and stays a folder, when only the note about it could not be saved', async () => {
    stubStoryInvoke({ folder_git_make_first_commit: FIRST_COMMIT });
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ reportError });
    injectDbFault({ match: /UPDATE projects SET kind/, message: 'disk full' });

    await track();

    expect(reportError).toHaveBeenCalledOnce();
    expect(kindInStore()).toBe('folder');
  });

  it('makes the first commit of a repository with a branch open and leaves it a repository', async () => {
    const loadProjectGitStatus = vi.fn(async () => undefined);
    useAppStore.setState((state) => ({
      projects: state.projects.map((project) => ({ ...project, kind: 'repo' as const })),
      projectGitStatus: { [HARBORLINE]: UNBORN },
      loadProjectGitStatus,
    }));
    stubStoryInvoke({ folder_git_make_first_commit: FIRST_COMMIT });

    await track();

    expect(loadProjectGitStatus).toHaveBeenCalledWith({ projectId: HARBORLINE });
    expect(kindInStore()).toBe('repo');
  });

  it('refuses a repository that already has a commit', async () => {
    useAppStore.setState((state) => ({
      projects: state.projects.map((project) => ({ ...project, kind: 'repo' as const })),
      projectGitStatus: { [HARBORLINE]: { ...UNBORN, state: 'ready' } },
    }));

    await expect(track()).rejects.toThrow('harborline is already tracked with git');
    expect(invoked('folder_git_make_first_commit')).toEqual([]);
  });
});
