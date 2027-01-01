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
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';

const dialog = vi.hoisted(() => ({ open: vi.fn(async (): Promise<string | null> => null) }));

vi.mock('@tauri-apps/plugin-dialog', () => ({ open: dialog.open }));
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

const MOVED = '/work/elsewhere/harborline';

type RelocateArgs = {
  readonly args: { readonly fromRoot: string; readonly toRoot: string };
};

type PresenceArgs = {
  readonly args: { readonly folderPath: string };
};

const RELOCATED = {
  relocationId: 'relocation-1',
  repairedGitLinks: true,
  repairError: null,
  restoredSessionFolders: 0,
};

const rootInStore = (): string | undefined =>
  useAppStore.getState().projects.find((project) => project.id === HARBORLINE)?.rootPath;

const choose = () => useAppStore.getState().chooseProjectFolder({ projectId: HARBORLINE });

type Moves = {
  readonly moved: RelocateArgs['args'][];
  readonly prepared: string[];
};

type AnswerParams = {
  readonly refusal?: string;
};

const answerMoves = ({ refusal }: AnswerParams = {}): Moves => {
  const moves: Moves = { moved: [], prepared: [] };
  stubStoryInvoke({
    project_relocate: ({ args }: RelocateArgs) => {
      if (refusal !== undefined) {
        throw new Error(refusal);
      }
      moves.moved.push(args);
      return RELOCATED;
    },
    project_relocation_undo: RELOCATED,
    repo_identity: () => {
      throw new Error('not a git repository');
    },
    folder_git_probe: ({ path }: { readonly path: string }) => ({
      path,
      state: 'none',
      rootPath: null,
      branch: null,
      commitCount: 0,
      remoteUrl: null,
      hasRemoteBranch: false,
    }),
    file_versions_folder_presence: ({ args }: PresenceArgs) =>
      args.folderPath === ROOT ? 'missing' : 'present',
  });
  useAppStore.setState({
    prepareFolderVersions: vi.fn(async ({ folder }: { readonly folder: Project }) => {
      moves.prepared.push(folder.rootPath);
    }),
  });
  return moves;
};

beforeEach(async () => {
  await resetStoryStore();
  dialog.open.mockReset();
  await seed({ kind: 'folder' });
});

describe('chooseProjectFolder', () => {
  it('a folder project moves with its saved versions', async () => {
    const moves = answerMoves();
    dialog.open.mockResolvedValue(MOVED);

    expect(await choose()).toBe('moved');

    expect(moves.moved).toEqual([
      expect.objectContaining({ projectId: HARBORLINE, fromRoot: ROOT, toRoot: MOVED }),
    ]);
    expect(moves.prepared).toEqual([MOVED]);
    expect(rootInStore()).toBe(MOVED);
    expect(useAppStore.getState().folderPresence[HARBORLINE]).toBe('present');
    expect(useAppStore.getState().projectGitStatus[HARBORLINE]).toBeUndefined();
  });

  it('undo brings the old path back', async () => {
    const moves = answerMoves();
    dialog.open.mockResolvedValue(MOVED);
    await choose();

    await useAppStore.getState().undoRelocation();

    expect(rootInStore()).toBe(ROOT);
    expect(useAppStore.getState().projectRelocationError).toBeNull();
    expect(useAppStore.getState().folderPresence[HARBORLINE]).toBe('missing');
    expect(moves.prepared).toEqual([MOVED]);
  });

  it('changes nothing when no folder is picked', async () => {
    const moves = answerMoves();

    expect(await choose()).toBe('cancelled');

    expect(moves.moved).toEqual([]);
    expect(rootInStore()).toBe(ROOT);
  });

  it('says why a move was refused, keeps the path, and can be tried again', async () => {
    answerMoves({ refusal: 'An agent is working in this folder.' });
    dialog.open.mockResolvedValue(MOVED);

    await expect(choose()).rejects.toThrow('An agent is working in this folder.');
    expect(rootInStore()).toBe(ROOT);
    expect(useAppStore.getState().projectRelocationPhase).toBe('idle');

    answerMoves();
    expect(await choose()).toBe('moved');
  });
});
