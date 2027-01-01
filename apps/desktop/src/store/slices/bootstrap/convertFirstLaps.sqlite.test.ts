import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject, insertWorkspace, setSetting } from '@goodboy/db';
import {
  brandId,
  type BootstrapStage,
  type Project,
  type ProjectId,
  type WorkspaceGitStatus,
  type WorkspaceId,
} from '@goodboy/types';
import { TEST_NOW } from '@goodboy/types/testing';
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
import { convertFirstLaps } from './convertFirstLaps';
import { bootstrapPhaseKey, freshBootstrapPhase, serializeBootstrapPhase } from './phase';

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

const LEDGER = brandId<ProjectId>({ value: 'project-ledger-core' });
const RELAY = brandId<ProjectId>({ value: 'project-notify-relay' });

type PhaseParams = {
  readonly projectId: ProjectId;
  readonly stage: BootstrapStage;
};

const savePhase = ({ projectId, stage }: PhaseParams): Promise<void> =>
  setSetting(
    storySqlite(),
    bootstrapPhaseKey(projectId),
    serializeBootstrapPhase({ ...freshBootstrapPhase(TEST_NOW), stage }),
  );

const kinds = async (): Promise<ReadonlyArray<string>> =>
  (
    await rowsOf<{ readonly name: string; readonly kind: string }>({
      sql: 'SELECT name, kind FROM projects ORDER BY name',
    })
  ).map(({ name, kind }) => `${name} ${kind}`);

const phaseKeys = async (): Promise<ReadonlyArray<string>> =>
  (
    await rowsOf<{ readonly key: string }>({
      sql: "SELECT key FROM settings WHERE key LIKE 'bootstrap.phase.%' ORDER BY key",
    })
  ).map(({ key }) => key);

const convert = () => convertFirstLaps({ get: useAppStore.getState });

const UNBORN: WorkspaceGitStatus = {
  state: 'unborn',
  branch: 'main',
  headSubject: null,
  upstreamDistance: { kind: 'unknown', reason: 'no-upstream' },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  upstream: null,
  inProgress: null,
};

beforeEach(async () => {
  await resetStoryStore();
  await seed({ kind: 'repo' });
  for (const [id, name] of [
    [LEDGER, 'ledger-core'],
    [RELAY, 'notify-relay'],
  ] as const) {
    await insertProject({
      db: storySqlite(),
      project: buildStoryProject({
        id,
        workspaceId: ACME,
        name,
        rootPath: `/work/${name}`,
        kind: 'repo',
      }),
    });
  }
});

describe('convertFirstLaps', () => {
  it('first-lap, moving, done', async () => {
    await savePhase({ projectId: HARBORLINE, stage: 'first-lap' });
    await savePhase({ projectId: LEDGER, stage: 'moving' });
    await savePhase({ projectId: RELAY, stage: 'done' });

    await convert();

    expect(await kinds()).toEqual(['harborline folder', 'ledger-core repo', 'notify-relay repo']);
    expect(await phaseKeys()).toEqual([bootstrapPhaseKey(LEDGER), bootstrapPhaseKey(RELAY)]);
    expect(await storedPlace()).toMatchObject({ kind: 'folder', git: 'in-place' });
    await useAppStore.getState().hydrateFolderPurposes();
    expect(useAppStore.getState().folderPurpose[HARBORLINE]).toBe('code');

    await convert();
    expect(await phaseKeys()).toHaveLength(2);
  });

  it('a failed write leaves it usable', async () => {
    await savePhase({ projectId: HARBORLINE, stage: 'first-lap' });
    await savePhase({ projectId: LEDGER, stage: 'first-lap' });
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ reportError });
    injectDbFault({ match: /UPDATE projects SET kind/, message: 'disk full' });

    await convert();

    expect(reportError).toHaveBeenCalledOnce();
    expect(await kinds()).toEqual(['harborline repo', 'ledger-core folder', 'notify-relay repo']);
    expect(await phaseKeys()).toEqual([bootstrapPhaseKey(HARBORLINE)]);

    await convert();

    expect(await storedPlace()).toMatchObject({ kind: 'folder', git: 'in-place' });
    expect(await phaseKeys()).toEqual([]);
  });
});

describe('a repository with no commit', () => {
  it('works in its folder once git was read', async () => {
    stubStoryInvoke({ project_git_status: UNBORN });
    useAppStore.setState({ prepareFolderVersions: vi.fn(async () => undefined) });

    await useAppStore.getState().loadProjectGitStatus({ projectId: HARBORLINE });

    expect(kindInStore()).toBe('folder');
    expect(await storedPlace()).toMatchObject({ kind: 'folder', git: 'in-place' });
  });

  it('a read of the old folder changes nothing once the project moved', async () => {
    const moved = '/work/moved/harborline';
    stubStoryInvoke({
      project_git_status: async () => {
        await storySqlite().execute('UPDATE projects SET root_path = ? WHERE id = ?', [
          moved,
          HARBORLINE,
        ]);
        useAppStore.setState(({ projects }) => ({
          projects: projects.map((project) => ({ ...project, rootPath: moved })),
        }));
        return UNBORN;
      },
    });

    await useAppStore.getState().loadProjectGitStatus({ projectId: HARBORLINE });

    expect(kindInStore()).toBe('repo');
    expect(useAppStore.getState().projectGitStatus[HARBORLINE]).toBeUndefined();
    expect(await storedPlace()).toMatchObject({ kind: 'repo', root_path: moved, git: null });
  });

  it('a move that reached only the database yet is not written over', async () => {
    const moved = '/work/moved/harborline';
    stubStoryInvoke({
      project_git_status: async () => {
        await storySqlite().execute('UPDATE projects SET root_path = ? WHERE id = ?', [
          moved,
          HARBORLINE,
        ]);
        return UNBORN;
      },
    });

    await useAppStore.getState().loadProjectGitStatus({ projectId: HARBORLINE });

    expect(kindInStore()).toBe('repo');
    expect(await storedPlace()).toMatchObject({ kind: 'repo', root_path: moved, git: null });
  });

  it('an unborn repository with a mount stays', async () => {
    stubStoryInvoke({ project_git_status: UNBORN });
    await openABranch();

    await useAppStore.getState().loadProjectGitStatus({ projectId: HARBORLINE });

    expect(kindInStore()).toBe('repo');
    expect(await storedPlace()).toMatchObject({ kind: 'repo', git: null });
  });

  it('stays as it is when git could not be read', async () => {
    stubStoryInvoke({
      project_git_status: () => {
        throw new Error('git is busy');
      },
    });

    await useAppStore.getState().loadProjectGitStatus({ projectId: HARBORLINE });

    expect(kindInStore()).toBe('repo');
  });
});
