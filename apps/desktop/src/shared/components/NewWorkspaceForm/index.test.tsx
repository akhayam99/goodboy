// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);
const { dialog } = vi.hoisted(() => {
  const picks: Array<string | null> = [];
  return { dialog: { picks } };
});
vi.mock('@tauri-apps/plugin-dialog', () => ({
  open: vi.fn(async () => dialog.picks.shift() ?? null),
}));
vi.mock('@tauri-apps/api/path', () => ({ homeDir: vi.fn(async () => '/mock') }));

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { describeProjectAdoption } from '@goodboy/db';
import {
  NEW_WORKSPACE_PERMISSION_MODE,
  type FolderGitProbe,
  type FolderSignals,
  type GitRepoCheck,
} from '@goodboy/types';
import { aFolderSignals, aProject, aWorkspace } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { SETTING_NEW_PROJECT_PARENT } from '../../../features/settings/settings';
import type { CreateWorkspaceWithFoldersParams } from '../../../store/slices/workspaces/createWorkspaceWithFolders';
import { FOLDER_FACE_COPY } from '../../../features/workspace/folderFaceCopy';
import { DEFAULT_MODE_COPY } from '../../copy/defaultModeCopy';
import { NewWorkspaceForm } from './index';
import { FirstRunForm } from './testing/FirstRunForm';

const ACME_WEB = '/mock/Code/acme-web';
const HARBORLINE = '/mock/Code/harborline';
const DOCS = '/mock/Code/acme-docs';
const DENIED = '/mock/Documents/acme-web';
const SITE = '/mock/Code/acme-site';
const RESEARCH = '/mock/Documents/acme-research';
const NORTHWIND_ROOT = '/mock/Code/northwind';
const WSL = '\\\\wsl$\\Ubuntu\\work\\ledger-core';
const SHARE = '\\\\harborline-nas\\work\\ledger-core';
const FOREIGN = 'D:\\work\\ledger-core';
const HANDBOOK = `${NORTHWIND_ROOT}/handbook`;
const NORTHWIND = aWorkspace({ name: 'Northwind', slug: 'northwind' });
const PAYMENTS = aProject({
  workspaceId: NORTHWIND.id,
  name: 'payments-api',
  rootPath: `${HARBORLINE}/payments-api`,
});

type RepoParams = {
  readonly path: string;
  readonly branch: string;
};

type PathParams = {
  readonly path: string;
};

const repoAt = ({ path, branch }: RepoParams): GitRepoCheck => ({
  isRepo: true,
  rootPath: path,
  resolvedPath: path,
  defaultBranch: branch,
  error: null,
  errorKind: null,
});

const plainAt = ({ path }: PathParams): GitRepoCheck => ({
  isRepo: false,
  rootPath: null,
  resolvedPath: path,
  defaultBranch: null,
  error: 'not a git repository',
  errorKind: 'not_a_repository',
});

type RefusedParams = PathParams & {
  readonly code: 'wsl_folder' | 'network_folder' | 'other_account';
};

const refusedAt = ({ path, code }: RefusedParams): GitRepoCheck => ({
  isRepo: false,
  rootPath: null,
  resolvedPath: path,
  defaultBranch: null,
  error: code,
  errorKind: code,
});

type TrackedParams = PathParams & {
  readonly isOnline: boolean;
};

const trackedAt = ({ path, isOnline }: TrackedParams): FolderGitProbe => ({
  path,
  state: 'tracked',
  rootPath: path,
  branch: 'main',
  remoteUrl: null,
  commitCount: 4,
  hasRemoteBranch: isOnline,
});

const CHECKS: Readonly<Record<string, GitRepoCheck>> = {
  [WSL]: refusedAt({ path: WSL, code: 'wsl_folder' }),
  [SHARE]: refusedAt({ path: SHARE, code: 'network_folder' }),
  [FOREIGN]: refusedAt({ path: FOREIGN, code: 'other_account' }),
  [ACME_WEB]: repoAt({ path: ACME_WEB, branch: 'main' }),
  [HARBORLINE]: plainAt({ path: HARBORLINE }),
  [DOCS]: plainAt({ path: DOCS }),
  [SITE]: plainAt({ path: SITE }),
  [RESEARCH]: plainAt({ path: RESEARCH }),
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
  [RESEARCH]: aFolderSignals({
    path: RESEARCH,
    counts: { video: 520, pdf: 120 },
    totalBytes: 38 * 1024 * 1024 * 1024,
  }),
};

const FIRST_COMMIT_PLAN = {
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
  ],
  hasIgnoreFile: false,
  secretsInHistory: [],
  nested: [],
};

const pathOf = (args: unknown): string =>
  typeof args === 'object' && args !== null && 'path' in args ? String(args.path) : '';

let useAppStore: StoryStore;
const probe = vi.fn(async ({ path }: PathParams): Promise<FolderGitProbe> =>
  trackedAt({ path, isOnline: true }),
);
const createWorkspaceWithFolders = vi.fn();
const openWorkspace = vi.fn();
const openSessionDraft = vi.fn();
const addWorkspace = vi.fn();
const onCreated = vi.fn();
const onCancel = vi.fn();

const lastRequest = (): CreateWorkspaceWithFoldersParams =>
  createWorkspaceWithFolders.mock.lastCall?.[0];

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  dialog.picks = [];
  probe.mockReset().mockImplementation(async ({ path }) => trackedAt({ path, isOnline: true }));
  stubStoryInvoke({
    validate_git_repo: (args: unknown) => CHECKS[pathOf(args)] ?? plainAt({ path: pathOf(args) }),
    scan_child_repos: (args: unknown) => CHILDREN[pathOf(args)] ?? [],
    repo_identity: { rootCommits: [], remoteUrl: null },
    folder_git_probe: (args: unknown) => probe({ path: pathOf(args) }),
    open_privacy_settings: null,
    find_code_folders: { lookedIn: [], cut: null, folders: [] },
    read_folder_signals: (args: unknown) =>
      SIGNALS[pathOf(args)] ?? aFolderSignals({ path: pathOf(args) }),
    folder_git_first_commit_plan: FIRST_COMMIT_PLAN,
  });
  createWorkspaceWithFolders
    .mockReset()
    .mockImplementation(async ({ workspaceId, name }: CreateWorkspaceWithFoldersParams) => ({
      workspace: aWorkspace({ id: workspaceId, name }),
      projects: [aProject({ workspaceId, name: 'acme-api' })],
      movedSessionCount: 0,
    }));
  openWorkspace.mockReset().mockResolvedValue({ kind: 'here' });
  openSessionDraft.mockReset();
  addWorkspace.mockReset().mockResolvedValue(NORTHWIND);
  onCreated.mockReset();
  onCancel.mockReset();
  useAppStore.setState({
    workspaces: [NORTHWIND],
    projects: [],
    createWorkspaceWithFolders,
    openWorkspace,
    openSessionDraft,
    addWorkspace,
  });
});

afterEach(() => {
  cleanup();
});

const renderFirstRun = async () => {
  render(<FirstRunForm onCreated={onCreated} onBack={onCancel} />);
  await screen.findByRole('button', { name: /^Choose a folder/ });
};

const chooseFolder = async ({ path }: PathParams) => {
  dialog.picks = [path];
  click(/^Choose (a )?folder/);
  await screen.findByRole('list', { name: 'Projects' });
};

const renderNew = async () => {
  render(<NewWorkspaceForm mode="new" onCreated={onCreated} />);
  await screen.findByRole('button', { name: /^Choose a folder/ });
};

const openPermissions = () => click('Change what new sessions start with');

const permissionModes = (): HTMLElement =>
  screen.getByRole('tablist', { name: DEFAULT_MODE_COPY.label });

const pickedPermission = (): string | null =>
  within(permissionModes()).getByRole('tab', { selected: true }).textContent;

type PickPermissionParams = {
  readonly label: string;
};

const pickPermission = ({ label }: PickPermissionParams) =>
  fireEvent.click(within(permissionModes()).getByRole('tab', { name: label }));

describe('NewWorkspaceForm', () => {
  it('offers three ways in when no folder for code is found, and no button to press yet', async () => {
    await renderFirstRun();

    screen.getByRole('button', { name: /^Clone a repository/ });
    screen.getByRole('button', { name: /^Start a new one/ });
    expect(screen.queryByRole('button', { name: /^Use/ })).toBeNull();
    expect(document.querySelector('dialog')).toBeNull();
  });

  it('shows a picked repository with Git and its default branch, named after the folder', async () => {
    await renderFirstRun();
    await chooseFolder({ path: ACME_WEB });

    const row = within(screen.getByRole('list', { name: 'Projects' }));
    expect(row.getByText('acme-web')).toBeDefined();
    expect(row.getByText('~/Code/acme-web')).toBeDefined();
    expect(row.getByText('Git')).toBeDefined();
    expect(row.getByText('main')).toBeDefined();
    expect(screen.getByRole('textbox', { name: 'Workspace name' })).toHaveProperty(
      'value',
      'Acme web',
    );
    expect(screen.getByText('1 folder')).toBeDefined();
  });

  it('promises no branch for a repository that nothing online knows, and says nothing until that is read', async () => {
    let answer: (found: FolderGitProbe) => void = () => undefined;
    probe.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    await renderFirstRun();
    await chooseFolder({ path: ACME_WEB });

    expect(screen.getByRole('button', { name: /^Use/ })).toHaveProperty('disabled', false);
    expect(screen.queryByText(FOLDER_FACE_COPY.branchTrust)).toBeNull();
    expect(screen.queryByText(FOLDER_FACE_COPY.inPlaceTrust)).toBeNull();

    answer(trackedAt({ path: ACME_WEB, isOnline: false }));

    await screen.findByText(FOLDER_FACE_COPY.inPlaceTrust);
    expect(screen.queryByText(FOLDER_FACE_COPY.branchTrust)).toBeNull();
  });

  it('promises a branch for a repository that is online', async () => {
    await renderFirstRun();
    await chooseFolder({ path: ACME_WEB });

    await screen.findByText(FOLDER_FACE_COPY.branchTrust);
  });

  it('says both when some of the picked repositories are online, and follows the ticks', async () => {
    probe.mockImplementation(async ({ path }) =>
      trackedAt({ path, isOnline: !path.endsWith('ledger-core') }),
    );
    await renderFirstRun();
    await chooseFolder({ path: HARBORLINE });

    await screen.findByText(FOLDER_FACE_COPY.mixedTrust);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Include ledger-core' }));

    expect(screen.getByText(FOLDER_FACE_COPY.branchTrust)).toBeDefined();
  });

  it('draws no promise when the repository could not be read', async () => {
    probe.mockRejectedValue(new Error('git is not here'));
    await renderFirstRun();
    await chooseFolder({ path: ACME_WEB });
    await waitFor(() => expect(probe).toHaveBeenCalled());

    expect(screen.queryByText(FOLDER_FACE_COPY.branchTrust)).toBeNull();
    expect(screen.queryByText(FOLDER_FACE_COPY.inPlaceTrust)).toBeNull();
  });

  it.each([
    [WSL, "Goodboy can't work in WSL folders yet. Keep the project on a Windows disk."],
    [SHARE, "Goodboy can't work on a network folder yet. Keep the project on this computer."],
    [FOREIGN, "Git doesn't trust this folder, because another Windows account owns it."],
  ])(
    'says in one sentence why %s is refused, by its name, and creates nothing',
    async (path, line) => {
      await renderFirstRun();
      await chooseFolder({ path });

      const row = within(screen.getByRole('list', { name: 'Projects' }));
      row.getByText('ledger-core');
      expect(row.getByRole('alert').textContent).toContain(line);
      expect(document.body.textContent).not.toMatch(/wsl_folder|network_folder|other_account/);
      expect(screen.getByRole('button', { name: /^Use/ })).toHaveProperty('disabled', true);
      expect(createWorkspaceWithFolders).not.toHaveBeenCalled();
    },
  );

  it('creates the workspace on Create, with its name edited in place, and hands back its id', async () => {
    await renderFirstRun();
    await chooseFolder({ path: ACME_WEB });
    fireEvent.change(screen.getByRole('textbox', { name: 'Workspace name' }), {
      target: { value: 'Acme storefront' },
    });

    click(/^Use/);

    await waitFor(() => expect(onCreated).toHaveBeenCalledOnce());
    expect(lastRequest()).toMatchObject({
      name: 'Acme storefront',
      folders: [{ kind: 'repository', rootPath: ACME_WEB, defaultBranch: 'main' }],
      moves: [],
    });
    expect(onCreated).toHaveBeenCalledWith({ workspaceId: lastRequest().workspaceId });
  });

  it('lists the repositories inside a folder, checked, and counts the ones that stay', async () => {
    await renderFirstRun();
    await chooseFolder({ path: HARBORLINE });

    expect(screen.getByText('Found 3 repositories in harborline.')).toBeDefined();
    expect(screen.getByText('3 folders')).toBeDefined();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Include ledger-core' }));

    expect(screen.getByText('2 folders')).toBeDefined();
  });

  it('asks what a plain folder is for, preselects Documents and never says git', async () => {
    await renderFirstRun();
    await chooseFolder({ path: DOCS });

    const row = within(screen.getByRole('list', { name: 'Projects' }));
    expect(row.getByText('Looks like documents: 86 Markdown files and 12 PDFs')).toBeDefined();
    const faces = row.getByRole('tablist', { name: 'What acme-docs is for' });
    expect(
      within(faces)
        .getByRole('tab', { name: /Documents/ })
        .getAttribute('aria-selected'),
    ).toBe('true');
    expect(row.getAllByText('Documents')).toHaveLength(2);
    expect(row.queryByRole('checkbox')).toBeNull();
    const codeCard = within(faces).getByRole('tab', { name: /Code project/ });
    expect(row.queryAllByText(/\bgit\b/i).filter((node) => !codeCard.contains(node))).toEqual([]);
    expect(
      screen.getByText(
        'Agents edit files in place. Each turn is saved first, so you can restore it.',
      ),
    ).toBeDefined();
    click(/^Use/);

    await waitFor(() => expect(createWorkspaceWithFolders).toHaveBeenCalled());
    expect(lastRequest().folders).toEqual([
      { kind: 'plain', rootPath: DOCS, purpose: 'documents' },
    ]);
  });

  it('offers git to a code folder, unticked, and says how many files go in', async () => {
    await renderFirstRun();
    await chooseFolder({ path: SITE });

    expect(screen.getByText('Looks like code: a package.json and 214 source files')).toBeDefined();
    expect(screen.getByText('No git yet')).toBeDefined();
    const track = screen.getByRole('checkbox', {
      name: 'Track it with git when the workspace is created',
    });
    expect(track).toHaveProperty('checked', false);
    fireEvent.click(track);

    expect(
      await screen.findByText(
        '214 files go in the first commit. Dependencies, build output and secrets stay out.',
      ),
    ).toBeDefined();
    click(/^Use/);
    await waitFor(() => expect(createWorkspaceWithFolders).toHaveBeenCalled());
    expect(lastRequest().folders).toEqual([{ kind: 'git-init', rootPath: SITE }]);
  });

  it('switches the face on the row and drops the git box for Documents', async () => {
    await renderFirstRun();
    await chooseFolder({ path: SITE });

    fireEvent.click(screen.getByRole('tab', { name: /Documents/ }));

    expect(screen.queryByRole('checkbox', { name: /Track it with git/ })).toBeNull();
    expect(
      screen.getByText(
        'Agents edit Markdown and text files. Word, PDF, Pages and Keynote files stay read only.',
      ),
    ).toBeDefined();
  });

  it('asks the whole repository or only this folder for a folder inside a repository', async () => {
    await renderFirstRun();
    await chooseFolder({ path: HANDBOOK });

    expect(screen.getByText('handbook is inside the git repository northwind.')).toBeDefined();
    const scope = screen.getByRole('tablist', { name: 'What agents work on in handbook' });
    expect(
      within(scope)
        .getByRole('tab', { name: /The whole repository/ })
        .getAttribute('aria-selected'),
    ).toBe('true');
    fireEvent.click(within(scope).getByRole('tab', { name: /Only this folder/ }));
    click(/^Use/);

    await waitFor(() => expect(createWorkspaceWithFolders).toHaveBeenCalled());
    expect(lastRequest()).toMatchObject({
      name: 'Handbook',
      folders: [{ kind: 'plain', rootPath: HANDBOOK, purpose: 'documents' }],
    });
  });

  it('says before Create what a very large folder keeps no versions of', async () => {
    await renderFirstRun();
    await chooseFolder({ path: RESEARCH });

    expect(screen.getByText('Looks like documents: 640 files, most of them video')).toBeDefined();
    expect(screen.getByText('acme-research holds 38 GB, mostly video.')).toBeDefined();
    expect(screen.getByText(/Versions are kept for files under 15 MB/)).toBeDefined();
  });

  it('names why macOS refused a folder, keeps Create off and offers the three ways out', async () => {
    const userAgent = vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Macintosh');
    await renderFirstRun();
    await chooseFolder({ path: DENIED });

    expect(screen.getByText('Allow access to ~/Documents/acme-web.')).toBeDefined();
    expect(screen.getByText('Allow access or choose another folder.')).toBeDefined();
    expect(screen.getByRole('button', { name: /^Use/ })).toHaveProperty('disabled', true);
    click('Open Privacy settings');

    await waitFor(() =>
      expect(storySpies.tauriInvoke).toHaveBeenCalledWith('open_privacy_settings', {}),
    );
    expect(screen.getByRole('button', { name: 'Retry' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Choose another folder' })).toBeDefined();
    userAgent.mockRestore();
  });

  it('moves a folder another workspace holds on Create, never on the click', async () => {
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
    const adoptProject = vi.fn();
    useAppStore.setState({ adoptProject });
    await renderFirstRun();
    await chooseFolder({ path: HARBORLINE });

    expect(
      screen.getByText('payments-api is already in Northwind, with 3 sessions.'),
    ).toBeDefined();
    click('Move it here');

    expect(screen.getByText('payments-api moves to Harborline with its 3 sessions.')).toBeDefined();
    expect(adoptProject).not.toHaveBeenCalled();
    click('Undo');
    expect(
      screen.getByText('payments-api is already in Northwind, with 3 sessions.'),
    ).toBeDefined();
    click('Leave it out');
    expect(screen.queryByText('payments-api')).toBeNull();
    expect(screen.getByText('2 folders')).toBeDefined();
  });

  it('shows a failed Create under the actions, keeps the draft and reads Retry', async () => {
    createWorkspaceWithFolders.mockRejectedValueOnce(new Error('database is locked'));
    await renderFirstRun();
    await chooseFolder({ path: ACME_WEB });

    click(/^Use/);

    expect(await screen.findByRole('alert')).toBeDefined();
    expect(screen.getByText('database is locked')).toBeDefined();
    expect(screen.getByRole('button', { name: /^retry/i })).toBeDefined();
    expect(screen.getByText('acme-web')).toBeDefined();
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('says what new sessions start with before Create, and asks nothing', async () => {
    await renderNew();
    await chooseFolder({ path: ACME_WEB });

    screen.getByText('New sessions start with Full access.');
    expect(screen.queryByRole('tablist', { name: DEFAULT_MODE_COPY.label })).toBeNull();
    click(/create workspace/i);

    await waitFor(() => expect(createWorkspaceWithFolders).toHaveBeenCalled());
    expect(lastRequest().defaultPermissionMode).toBe(NEW_WORKSPACE_PERMISSION_MODE);
  });

  it('opens the four modes on Change, and says what the picked one becomes on your agents', async () => {
    useAppStore.setState(({ providers }) => ({
      providers: providers.map((provider) => ({
        ...provider,
        connection:
          provider.id === 'anthropic' || provider.id === 'codex' ? 'connected' : 'missing',
      })),
    }));
    await renderNew();
    await chooseFolder({ path: ACME_WEB });
    openPermissions();

    expect(
      within(permissionModes())
        .getAllByRole('tab')
        .map((tab) => tab.textContent),
    ).toEqual(['Read only', 'Ask first', 'Edits allowed', 'Full access']);
    expect(screen.queryByText(/it runs as/)).toBeNull();
    pickPermission({ label: 'Ask first' });

    screen.getByText('New sessions start with Ask first.');
    screen.getByText(/On Codex it runs as Read only\./);
  });

  it('carries the pick when Use creates the workspace at once', async () => {
    stubStoryInvoke({
      validate_git_repo: (args: unknown) => CHECKS[pathOf(args)] ?? plainAt({ path: pathOf(args) }),
      scan_child_repos: [],
      repo_identity: { rootCommits: [], remoteUrl: null },
      find_code_folders: {
        lookedIn: ['/mock/Code'],
        cut: null,
        folders: [
          {
            path: ACME_WEB,
            repositories: [{ path: ACME_WEB, name: 'acme-web', lastUsedAt: null }],
            lastUsedAt: null,
          },
        ],
      },
    });
    render(<NewWorkspaceForm mode="new" onCreated={onCreated} />);
    await screen.findByRole('button', { name: /^Use Acme web/ });
    openPermissions();
    pickPermission({ label: 'Edits allowed' });
    click(/^Use Acme web/);

    await waitFor(() => expect(createWorkspaceWithFolders).toHaveBeenCalled());
    expect(lastRequest().defaultPermissionMode).toBe('acceptEdits');
  });

  it('only tells it at the first launch, with nothing to press', async () => {
    await renderFirstRun();

    screen.getByText('New sessions start with Full access. You can change it in Rules.');
    expect(screen.queryByRole('button', { name: /what new sessions start with/ })).toBeNull();
  });

  it('keeps the picked permission through a failed Create and sends it again on Retry', async () => {
    createWorkspaceWithFolders.mockRejectedValueOnce(new Error('database is locked'));
    await renderNew();
    await chooseFolder({ path: ACME_WEB });
    openPermissions();
    pickPermission({ label: 'Ask first' });
    click(/create workspace/i);

    expect(await screen.findByText('database is locked')).toBeDefined();
    expect(pickedPermission()).toBe('Ask first');
    click(/^retry/i);

    await waitFor(() => expect(onCreated).toHaveBeenCalledOnce());
    expect(
      createWorkspaceWithFolders.mock.calls.map(([request]) => request.defaultPermissionMode),
    ).toEqual(['default', 'default']);
  });

  it('keeps the picked permission when the folder changes to one made from scratch', async () => {
    useAppStore.setState({ settings: { [SETTING_NEW_PROJECT_PARENT]: '/mock/Code' } });
    await renderNew();
    openPermissions();
    pickPermission({ label: 'Read only' });
    click(/^Start a new one/);

    expect(pickedPermission()).toBe('Read only');
    fireEvent.change(screen.getByRole('textbox', { name: 'Folder name' }), {
      target: { value: 'acme-api' },
    });
    await screen.findByText('~/Code/acme-api');
    click(/create workspace/i);

    await waitFor(() => expect(createWorkspaceWithFolders).toHaveBeenCalled());
    expect(lastRequest().defaultPermissionMode).toBe('plan');
  });

  it('locks the permission choice while the workspace is being made', async () => {
    createWorkspaceWithFolders.mockReturnValue(new Promise(() => undefined));
    await renderNew();
    await chooseFolder({ path: ACME_WEB });
    openPermissions();
    click(/create workspace/i);

    await waitFor(() =>
      expect(
        within(permissionModes())
          .getAllByRole('tab')
          .every((tab) => tab.hasAttribute('disabled')),
      ).toBe(true),
    );
  });

  it('starts from scratch and stays in setup', async () => {
    useAppStore.setState({ settings: { [SETTING_NEW_PROJECT_PARENT]: '/mock/Code' } });
    await renderFirstRun();
    fireEvent.click(screen.getByRole('button', { name: /^Start a new one/ }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Folder name' }), {
      target: { value: 'acme-api' },
    });

    expect(await screen.findByText('~/Code/acme-api')).toBeDefined();
    click(/^Use/);

    await waitFor(() => expect(onCreated).toHaveBeenCalledOnce());
    expect(lastRequest().folders).toEqual([
      { kind: 'scratch', parentPath: '/mock/Code', name: 'acme-api' },
    ]);
    expect(openWorkspace).not.toHaveBeenCalled();
    expect(openSessionDraft).not.toHaveBeenCalled();
  });

  it('offers to reconnect a disconnected workspace found at the picked folder', async () => {
    useAppStore.setState({
      checkReconnectCandidate: async () => ({
        workspaceId: NORTHWIND.id,
        workspaceName: 'Northwind',
        disconnectedAt: NORTHWIND.createdAt,
        sessionCount: 4,
        moved: null,
      }),
    });
    await renderFirstRun();
    await chooseFolder({ path: ACME_WEB });

    screen.getByText('If you reconnect Northwind, it keeps the permissions it had.');
    click('Reconnect Northwind');

    await waitFor(() =>
      expect(addWorkspace).toHaveBeenCalledWith({
        rootPath: ACME_WEB,
        defaultPermissionMode: NEW_WORKSPACE_PERMISSION_MODE,
      }),
    );
    expect(onCreated).toHaveBeenCalledWith({ workspaceId: NORTHWIND.id });
    expect(createWorkspaceWithFolders).not.toHaveBeenCalled();
  });

  it('restores the name on Escape while it is being edited', async () => {
    await renderFirstRun();
    await chooseFolder({ path: ACME_WEB });
    const name = screen.getByRole('textbox', { name: 'Workspace name' });
    fireEvent.focus(name);
    fireEvent.change(name, { target: { value: 'Acme sto' } });

    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });

    expect(name).toHaveProperty('value', 'Acme web');
  });

  it('goes Back through its own action row', async () => {
    await renderFirstRun();

    click('Back');

    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('adds folders to the workspace it names, with no name to ask', async () => {
    render(<NewWorkspaceForm mode="add" workspaceId={NORTHWIND.id} onCreated={onCreated} />);
    expect(screen.queryByRole('button', { name: /^Start a new one/ })).toBeNull();
    await chooseFolder({ path: ACME_WEB });

    expect(screen.queryByRole('textbox', { name: 'Workspace name' })).toBeNull();
    expect(screen.queryByText(/New sessions start with/)).toBeNull();
    click(/^add 1 folder/i);

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith({ workspaceId: NORTHWIND.id }));
    expect(lastRequest()).toMatchObject({ workspaceId: NORTHWIND.id, name: 'Northwind' });
    expect(lastRequest().defaultPermissionMode).toBeUndefined();
  });
});
