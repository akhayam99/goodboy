// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);
const { dialog } = vi.hoisted(() => {
  const picks: Array<string | null | Promise<string | null>> = [];
  return { dialog: { picks } };
});
vi.mock('@tauri-apps/plugin-dialog', () => ({
  open: vi.fn(async () => (await dialog.picks.shift()) ?? null),
}));
vi.mock('@tauri-apps/api/path', () => ({ homeDir: vi.fn(async () => '/mock') }));

import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { countRunningAdoptionAgents, describeProjectAdoption } from '@goodboy/db';
import type { FolderSignals, GitRepoCheck, WorkspaceId } from '@goodboy/types';
import { aFolderSignals, aProject, aWorkspace } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { SETTING_NEW_PROJECT_PARENT } from '../../../../features/settings/settings';
import { ReportedError } from '../../../../store/slices/notifications/reportedError';
import type { CreateWorkspaceWithFoldersParams } from '../../../../store/slices/workspaces/createWorkspaceWithFolders';
import type { NewWorkspaceMode } from '../newWorkspaceMode';
import { useWorkspaceDraft, type DraftStart } from './index';

const ACME_WEB = '/mock/Code/acme-web';
const HARBORLINE = '/mock/Code/harborline';
const DOCS = '/mock/Code/acme-docs';
const DENIED = '/mock/Documents/acme-web';
const SITE = '/mock/Code/acme-site';
const EMPTY = '/mock/Code/acme-empty';
const NORTHWIND_ROOT = '/mock/Code/northwind';
const HANDBOOK = `${NORTHWIND_ROOT}/handbook`;
const NORTHWIND = aWorkspace({ name: 'Northwind', slug: 'northwind' });
const PAYMENTS = aProject({
  workspaceId: NORTHWIND.id,
  name: 'payments-api',
  rootPath: `${HARBORLINE}/payments-api`,
});

type Deferred<T> = {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
};

const deferred = <T>(): Deferred<T> => {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

type RepoParams = {
  readonly path: string;
  readonly branch: string;
};

type PathParams = {
  readonly path: string;
};

const repoAt = ({ path, branch }: RepoParams) =>
  ({
    isRepo: true,
    rootPath: path,
    resolvedPath: path,
    defaultBranch: branch,
    error: null,
    errorKind: null,
  }) satisfies GitRepoCheck;

const plainAt = ({ path }: PathParams) =>
  ({
    isRepo: false,
    rootPath: null,
    resolvedPath: path,
    defaultBranch: null,
    error: 'not a git repository',
    errorKind: 'not_a_repository',
  }) satisfies GitRepoCheck;

const CHECKS: Readonly<Record<string, GitRepoCheck>> = {
  [ACME_WEB]: repoAt({ path: ACME_WEB, branch: 'main' }),
  [HARBORLINE]: plainAt({ path: HARBORLINE }),
  [`${HARBORLINE}/payments-api`]: repoAt({ path: `${HARBORLINE}/payments-api`, branch: 'main' }),
  [`${HARBORLINE}/ledger-core`]: repoAt({ path: `${HARBORLINE}/ledger-core`, branch: 'main' }),
  [`${HARBORLINE}/notify-relay`]: repoAt({
    path: `${HARBORLINE}/notify-relay`,
    branch: 'develop',
  }),
  [DOCS]: plainAt({ path: DOCS }),
  [SITE]: plainAt({ path: SITE }),
  [EMPTY]: plainAt({ path: EMPTY }),
  [HANDBOOK]: {
    isRepo: true,
    rootPath: NORTHWIND_ROOT,
    resolvedPath: HANDBOOK,
    defaultBranch: 'main',
    error: null,
    errorKind: null,
  },
  [DENIED]: {
    isRepo: false,
    rootPath: null,
    resolvedPath: DENIED,
    defaultBranch: null,
    error: 'Operation not permitted',
    errorKind: 'permission_denied',
  },
};

const CHILDREN: Readonly<Record<string, ReadonlyArray<unknown>>> = {
  [HARBORLINE]: [
    { name: 'payments-api', path: `${HARBORLINE}/payments-api`, defaultBranch: 'main' },
    { name: 'ledger-core', path: `${HARBORLINE}/ledger-core`, defaultBranch: 'main' },
    { name: 'notify-relay', path: `${HARBORLINE}/notify-relay`, defaultBranch: 'develop' },
  ],
};

const SIGNALS: Readonly<Record<string, FolderSignals>> = {
  [DOCS]: aFolderSignals({ path: DOCS, counts: { markdown: 86, pdf: 12 } }),
  [SITE]: aFolderSignals({ path: SITE, markers: ['package.json'], counts: { source: 214 } }),
  [EMPTY]: aFolderSignals({ path: EMPTY }),
};

let useAppStore: StoryStore;
const createWorkspaceWithFolders = vi.fn();
const openWorkspace = vi.fn();
const openSessionDraft = vi.fn();
const onCreated = vi.fn();

const pathOf = (args: unknown): string =>
  typeof args === 'object' && args !== null && 'path' in args ? String(args.path) : '';

const stubFolders = (overrides: Readonly<Record<string, unknown>> = {}) =>
  stubStoryInvoke({
    validate_git_repo: (args: unknown) => CHECKS[pathOf(args)] ?? plainAt({ path: pathOf(args) }),
    scan_child_repos: (args: unknown) => CHILDREN[pathOf(args)] ?? [],
    repo_identity: { rootCommits: [], remoteUrl: null },
    read_folder_signals: (args: unknown) =>
      SIGNALS[pathOf(args)] ?? aFolderSignals({ path: pathOf(args), counts: { markdown: 3 } }),
    ...overrides,
  });

const lastRequest = (): CreateWorkspaceWithFoldersParams =>
  createWorkspaceWithFolders.mock.lastCall?.[0];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  dialog.picks = [];
  stubFolders();
  createWorkspaceWithFolders
    .mockReset()
    .mockImplementation(async ({ workspaceId, name }: CreateWorkspaceWithFoldersParams) => ({
      workspace: aWorkspace({ id: workspaceId, name }),
      projects: [aProject({ workspaceId, name: 'acme-api' })],
      movedSessionCount: 0,
    }));
  openWorkspace.mockReset().mockResolvedValue({ kind: 'here' });
  openSessionDraft.mockReset();
  onCreated.mockReset();
  useAppStore.setState({
    workspaces: [NORTHWIND],
    projects: [],
    createWorkspaceWithFolders,
    openWorkspace,
    openSessionDraft,
  });
});

afterEach(() => {
  cleanup();
});

type HookParams = {
  readonly mode?: NewWorkspaceMode;
  readonly start?: DraftStart;
};

const draftHook = ({ mode = 'first-run', start = 'folder' }: HookParams = {}) =>
  renderHook(() => useWorkspaceDraft({ mode, start, onCreated }));

describe('useWorkspaceDraft', () => {
  it('reads a picked repository into the draft and writes nothing before Create', async () => {
    dialog.picks = [ACME_WEB];
    const { result } = draftHook();

    await act(() => result.current.choose());

    expect(result.current.stage).toBe('folders');
    expect(result.current.folders).toMatchObject([
      { kind: 'repository', path: ACME_WEB, defaultBranch: 'main', isIncluded: true },
    ]);
    expect(result.current.name).toBe('Acme web');
    expect(result.current.sourceName).toBe('acme-web');
    expect(createWorkspaceWithFolders).not.toHaveBeenCalled();
    expect(useAppStore.getState().workspaces).toEqual([NORTHWIND]);
  });

  it('names the workspace after the picked folder, never its parent', async () => {
    dialog.picks = [HARBORLINE];
    const { result } = draftHook();

    await act(() => result.current.choose());

    expect(result.current.name).toBe('Harborline');
    expect(result.current.found).toEqual({ parentName: 'harborline', repositoryCount: 3 });
  });

  it('lists the repositories inside a folder checked, and sends only the ones left checked', async () => {
    dialog.picks = [HARBORLINE];
    const { result } = draftHook();
    await act(() => result.current.choose());

    act(() => result.current.toggle({ path: `${HARBORLINE}/ledger-core` }));
    expect(result.current.folderCount).toBe(2);
    await act(() => result.current.create());

    expect(lastRequest().folders).toEqual([
      { kind: 'repository', rootPath: `${HARBORLINE}/payments-api`, defaultBranch: 'main' },
      { kind: 'repository', rootPath: `${HARBORLINE}/notify-relay`, defaultBranch: 'develop' },
    ]);
    expect(lastRequest().name).toBe('Harborline');
  });

  it('drops a late result for an older pick', async () => {
    const slow = deferred<GitRepoCheck>();
    stubFolders({
      validate_git_repo: (args: unknown) =>
        pathOf(args) === DOCS ? slow.promise : (CHECKS[pathOf(args)] ?? null),
    });
    dialog.picks = [DOCS, ACME_WEB];
    const { result } = draftHook();

    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.choose();
    });
    await act(() => result.current.choose());
    slow.resolve(CHECKS[DOCS] ?? plainAt({ path: DOCS }));
    await act(() => first);

    expect(result.current.folders.map((folder) => folder.path)).toEqual([ACME_WEB]);
    expect(result.current.name).toBe('Acme web');
  });

  it('keeps a newer pick when an older folder dialog answers late', async () => {
    const slow = deferred<string | null>();
    dialog.picks = [slow.promise, ACME_WEB];
    const { result } = draftHook();

    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.choose();
    });
    expect(result.current.isPicking).toBe(true);
    await act(() => result.current.choose());
    slow.resolve(DOCS);
    await act(() => first);

    expect(result.current.folders.map((folder) => folder.path)).toEqual([ACME_WEB]);
    expect(result.current.isPicking).toBe(false);
  });

  it('drops a folder picked after the visitor moved to start from scratch', async () => {
    const slow = deferred<string | null>();
    dialog.picks = [slow.promise];
    const { result } = draftHook();

    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = result.current.choose();
    });
    act(() => result.current.startScratch());
    expect(result.current.isPicking).toBe(false);
    slow.resolve(ACME_WEB);
    await act(() => pending);

    expect(result.current.stage).toBe('scratch');
    expect(result.current.folders).toEqual([]);
  });

  it('reads nothing for a folder picked after the form closed', async () => {
    const slow = deferred<string | null>();
    const validate = vi.fn((args: unknown) => CHECKS[pathOf(args)] ?? null);
    stubFolders({ validate_git_repo: validate });
    dialog.picks = [slow.promise];
    const { result, unmount } = draftHook();

    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = result.current.choose();
    });
    unmount();
    slow.resolve(ACME_WEB);
    await pending;

    expect(validate).not.toHaveBeenCalled();
  });

  it('preselects the face from what a plain folder holds and sends it with Create', async () => {
    dialog.picks = [DOCS];
    const { result } = draftHook();
    await act(() => result.current.choose());

    expect(result.current.folders).toMatchObject([
      { kind: 'plain', purpose: 'documents', preselected: 'documents', isGitInit: false },
    ]);
    await act(() => result.current.create());

    expect(lastRequest().folders).toEqual([
      { kind: 'plain', rootPath: DOCS, purpose: 'documents' },
    ]);
  });

  it('sends git init only for a code folder with the box ticked, and counts the first commit', async () => {
    stubFolders({
      folder_git_first_commit_plan: {
        rootPath: SITE,
        start: 'no_git',
        branch: 'main',
        author: { name: 'Dana Reyes', email: 'dana@acme.test', isFallback: false },
        entries: [
          {
            key: 'src',
            kind: 'included',
            files: 214,
            sample: [],
            isLeftOut: false,
            canToggle: false,
            isChanged: false,
            ignore: [],
          },
          {
            key: 'node_modules',
            kind: 'dependencies',
            files: 900,
            sample: [],
            isLeftOut: true,
            canToggle: true,
            isChanged: false,
            ignore: ['node_modules/'],
          },
        ],
        hasIgnoreFile: false,
        secretsInHistory: [],
        nested: [],
      },
    });
    dialog.picks = [SITE];
    const { result } = draftHook();
    await act(() => result.current.choose());
    expect(result.current.folders).toMatchObject([{ purpose: 'code' }]);

    act(() => result.current.setGitInit({ path: SITE, isGitInit: true }));
    await waitFor(() =>
      expect(result.current.folders).toMatchObject([{ isGitInit: true, firstCommitFiles: 214 }]),
    );
    await act(() => result.current.create());
    expect(lastRequest().folders).toEqual([{ kind: 'git-init', rootPath: SITE }]);

    act(() => result.current.setPurpose({ path: SITE, purpose: 'documents' }));
    expect(result.current.folders).toMatchObject([{ purpose: 'documents', isGitInit: false }]);
    await act(() => result.current.create());
    expect(lastRequest().folders).toEqual([
      { kind: 'plain', rootPath: SITE, purpose: 'documents' },
    ]);
  });

  it('preselects nothing for an empty folder and asks what it is for before Create', async () => {
    dialog.picks = [EMPTY];
    const { result } = draftHook();
    await act(() => result.current.choose());

    expect(result.current.folders).toMatchObject([{ purpose: null }]);
    expect(result.current.block).toBe('Pick what this folder is for.');
    await act(() => result.current.create());
    expect(createWorkspaceWithFolders).not.toHaveBeenCalled();

    act(() => result.current.setPurpose({ path: EMPTY, purpose: 'code' }));
    expect(result.current.block).toBeNull();
  });

  it('keeps the subfolder when Only this folder is picked inside a repository', async () => {
    dialog.picks = [HANDBOOK];
    const { result } = draftHook();
    await act(() => result.current.choose());

    expect(result.current.folders).toMatchObject([
      { kind: 'repository', path: NORTHWIND_ROOT, snappedFrom: HANDBOOK, scope: 'repository' },
    ]);
    expect(result.current.name).toBe('Northwind');
    act(() => result.current.setScope({ path: NORTHWIND_ROOT, scope: 'folder' }));
    expect(result.current.name).toBe('Handbook');
    await act(() => result.current.create());

    expect(lastRequest().folders).toEqual([
      { kind: 'plain', rootPath: HANDBOOK, purpose: 'documents' },
    ]);
  });

  it('asks what a folder is for when its contents cannot be read', async () => {
    stubFolders({
      read_folder_signals: () => {
        throw new Error('Operation not permitted');
      },
    });
    dialog.picks = [DOCS];
    const { result } = draftHook();
    await act(() => result.current.choose());

    expect(result.current.folders).toMatchObject([
      { kind: 'plain', purpose: null, signals: null, isSignalsUnreadable: true },
    ]);
    expect(result.current.block).toBe('Pick what this folder is for.');
  });

  it('keeps Create off for a folder macOS refused and re-reads the same path on Try again', async () => {
    dialog.picks = [DENIED];
    const { result } = draftHook();
    await act(() => result.current.choose());

    expect(result.current.folders).toMatchObject([
      { kind: 'unreadable', problem: 'permission_denied' },
    ]);
    expect(result.current.block).toBe('Allow access or choose another folder.');
    stubFolders({ validate_git_repo: repoAt({ path: DENIED, branch: 'main' }) });
    const pick = result.current.folders[0]?.pick ?? 0;
    await act(() => result.current.retry({ pick, path: DENIED }));

    expect(result.current.folders).toMatchObject([{ kind: 'repository', path: DENIED }]);
    expect(result.current.block).toBeNull();
  });

  it('asks before moving a folder another workspace holds, and moves it only on Create', async () => {
    useAppStore.setState({
      previewProjectAdoption: async ({ rootPath }) =>
        rootPath === PAYMENTS.rootPath
          ? { project: PAYMENTS, sourceWorkspace: NORTHWIND, sessionCount: 3, isShell: false }
          : null,
    });
    vi.mocked(describeProjectAdoption).mockResolvedValue({
      sourceWorkspaceId: NORTHWIND.id,
      sessionCount: 3,
      isShell: false,
    });
    dialog.picks = [HARBORLINE];
    const { result } = draftHook();
    await act(() => result.current.choose());

    expect(result.current.block).toBe('Move payments-api here or leave it out.');
    act(() => result.current.decide({ path: PAYMENTS.rootPath, choice: 'move' }));
    await act(() => result.current.create());

    expect(lastRequest().moves).toEqual([
      { projectId: PAYMENTS.id, fromWorkspaceId: NORTHWIND.id },
    ]);
    expect(lastRequest().folders.map((folder) => folder.kind)).toEqual([
      'repository',
      'repository',
    ]);
  });

  it('refuses the move while agents run in the other workspace, and Leave it out drops the row', async () => {
    useAppStore.setState({
      previewProjectAdoption: async ({ rootPath }) =>
        rootPath === PAYMENTS.rootPath
          ? { project: PAYMENTS, sourceWorkspace: NORTHWIND, sessionCount: 3, isShell: false }
          : null,
    });
    vi.mocked(describeProjectAdoption).mockResolvedValue({
      sourceWorkspaceId: NORTHWIND.id,
      sessionCount: 3,
      isShell: false,
    });
    vi.mocked(countRunningAdoptionAgents).mockResolvedValue(2);
    dialog.picks = [HARBORLINE];
    const { result } = draftHook();
    await act(() => result.current.choose());

    expect(result.current.folders[0]).toMatchObject({ conflict: { runningAgentCount: 2 } });
    act(() => result.current.leave({ path: PAYMENTS.rootPath }));

    expect(result.current.folderCount).toBe(2);
    expect(result.current.block).toBeNull();
    vi.mocked(countRunningAdoptionAgents).mockResolvedValue(0);
  });

  it('creates once with the draft workspace id, and Retry reuses it after a failure', async () => {
    createWorkspaceWithFolders.mockRejectedValueOnce(new Error('database is locked'));
    dialog.picks = [ACME_WEB];
    const { result } = draftHook();
    await act(() => result.current.choose());

    await act(() => result.current.create());
    expect(result.current.error).toContain('database is locked');
    expect(onCreated).not.toHaveBeenCalled();
    const firstId: WorkspaceId = lastRequest().workspaceId;
    await act(() => result.current.create());

    expect(createWorkspaceWithFolders).toHaveBeenCalledTimes(2);
    expect(lastRequest().workspaceId).toBe(firstId);
    expect(onCreated).toHaveBeenCalledWith({ workspaceId: firstId });
    expect(result.current.error).toBeNull();
  });

  it('says nothing a second time when the failure was already told, and Create works again', async () => {
    createWorkspaceWithFolders.mockRejectedValueOnce(new ReportedError('not loaded'));
    dialog.picks = [ACME_WEB];
    const { result } = draftHook();
    await act(() => result.current.choose());

    await act(() => result.current.create());
    expect(result.current.error).toBeNull();
    expect(result.current.isCreating).toBe(false);
    expect(onCreated).not.toHaveBeenCalled();

    await act(() => result.current.create());
    expect(onCreated).toHaveBeenCalledTimes(1);
  });

  it('keeps Create off until the scratch folder name is usable, and says what is wrong', async () => {
    const { result } = draftHook({ start: 'scratch' });
    await waitFor(() => expect(result.current.scratch.parent).toBe('/mock'));

    expect(result.current.block).toBe('Name the new folder.');
    act(() => result.current.scratch.setName('.hidden'));
    expect(result.current.scratch.nameProblem).toBe('Start the name with a letter or a number');
    act(() => result.current.scratch.setName('acme-api'));

    expect(result.current.block).toBeNull();
    expect(result.current.name).toBe('Acme api');
  });

  it('starts from scratch in setup: creates the folder, remembers the place and stays in setup', async () => {
    useAppStore.setState({ settings: { [SETTING_NEW_PROJECT_PARENT]: '/mock/Code' } });
    const { result } = draftHook({ start: 'scratch' });
    act(() => result.current.scratch.setName('acme-api'));

    await act(() => result.current.create());

    expect(lastRequest().folders).toEqual([
      { kind: 'scratch', parentPath: '/mock/Code', name: 'acme-api' },
    ]);
    expect(useAppStore.getState().settings[SETTING_NEW_PROJECT_PARENT]).toBe('/mock/Code');
    expect(onCreated).toHaveBeenCalledOnce();
    expect(openWorkspace).not.toHaveBeenCalled();
    expect(openSessionDraft).not.toHaveBeenCalled();
  });

  it('opens the new workspace on the normal New session page when started from scratch outside setup', async () => {
    useAppStore.setState({ settings: { [SETTING_NEW_PROJECT_PARENT]: '/mock/Code' } });
    openWorkspace.mockImplementation(async ({ id }) => {
      useAppStore.setState({ currentWorkspaceId: id });
      return { kind: 'here' };
    });
    const { result } = draftHook({ mode: 'new', start: 'scratch' });
    act(() => result.current.scratch.setName('acme-api'));

    await act(() => result.current.create());

    expect(openWorkspace).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Acme api', onRunning: 'new-window' }),
    );
    expect(openSessionDraft).toHaveBeenCalledOnce();
    expect(onCreated).toHaveBeenCalledOnce();
  });

  it('leaves this window where it is when the new workspace opened in another one', async () => {
    useAppStore.setState({ settings: { [SETTING_NEW_PROJECT_PARENT]: '/mock/Code' } });
    const { result } = draftHook({ mode: 'new', start: 'scratch' });
    act(() => result.current.scratch.setName('acme-api'));

    await act(() => result.current.create());

    expect(openSessionDraft).not.toHaveBeenCalled();
    expect(onCreated).toHaveBeenCalledOnce();
  });

  it('adds folders to the workspace it names, under that workspace name', async () => {
    dialog.picks = [ACME_WEB];
    const { result } = renderHook(() =>
      useWorkspaceDraft({ mode: 'add', workspaceId: NORTHWIND.id, onCreated }),
    );
    await act(() => result.current.choose());

    await act(() => result.current.create());

    expect(lastRequest()).toMatchObject({ workspaceId: NORTHWIND.id, name: 'Northwind' });
    expect(onCreated).toHaveBeenCalledWith({ workspaceId: NORTHWIND.id });
  });

  it('removing the last folder goes back to the empty step', async () => {
    dialog.picks = [ACME_WEB];
    const { result } = draftHook();
    await act(() => result.current.choose());

    act(() => result.current.remove({ path: ACME_WEB }));

    expect(result.current.stage).toBe('empty');
    expect(result.current.folderCount).toBe(0);
  });
});
