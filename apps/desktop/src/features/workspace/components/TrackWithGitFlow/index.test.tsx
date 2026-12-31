// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../worktree/worktree', async () =>
  (await import('../../../../store/storyHarness')).worktreeModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  brandId,
  type FirstCommitPlan,
  type FolderGitProbe,
  type Project,
  type ProjectId,
} from '@goodboy/types';
import { insertProject, insertWorkspace } from '@goodboy/db';
import { aProject, aWorkspace } from '@goodboy/types/testing';
import { answerFolderLease } from '../../../../test/answerFolderLease';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { FolderGitCard } from './FolderGitCard';

let useAppStore: StoryStore;

const WORKSPACE = aWorkspace({ name: 'Acme web' });
const WEB_PATH = '/work/acme/acme-web';

const WEB: Project = aProject({
  id: brandId<ProjectId>({ value: 'project-acme-web' }),
  workspaceId: WORKSPACE.id,
  name: 'acme-web',
  kind: 'folder',
  rootPath: WEB_PATH,
});

type EntryParams = {
  readonly key: string;
  readonly kind: FirstCommitPlan['entries'][number]['kind'];
  readonly files: number;
  readonly sample?: ReadonlyArray<string>;
};

const entry = ({ key, kind, files, sample = [key] }: EntryParams) => ({
  key,
  kind,
  files,
  sample,
  isLeftOut: kind !== 'included',
  canToggle: kind === 'dependencies' || kind === 'output',
  isChanged: false,
  ignore: kind === 'included' ? [] : [`/${key}`],
});

const PLAN: FirstCommitPlan = {
  rootPath: WEB_PATH,
  start: 'no_git',
  branch: 'main',
  author: { name: 'Dana Reyes', email: 'dana@acme.dev', isFallback: false },
  hasIgnoreFile: false,
  secretsInHistory: [],
  nested: [],
  entries: [
    entry({ key: 'src/', kind: 'included', files: 196 }),
    entry({ key: 'public/', kind: 'included', files: 12 }),
    entry({
      key: '.',
      kind: 'included',
      files: 6,
      sample: ['README.md', 'package.json', 'tsconfig.json'],
    }),
    entry({ key: 'node_modules/', kind: 'dependencies', files: 1204 }),
    entry({ key: 'dist/', kind: 'output', files: 38 }),
    entry({ key: '.env*', kind: 'secret', files: 1, sample: ['.env'] }),
  ],
};

type ProbeParams = {
  readonly state: FolderGitProbe['state'];
  readonly remoteUrl?: string | null;
};

const probeOf = ({ state, remoteUrl = null }: ProbeParams): FolderGitProbe => ({
  path: WEB_PATH,
  state,
  rootPath: state === 'none' ? null : WEB_PATH,
  branch: state === 'none' ? null : 'main',
  commitCount: state === 'tracked' ? 1 : 0,
  remoteUrl,
  hasRemoteBranch: false,
});

const invoked = (command: string): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls
    .filter(([name]) => String(name) === command)
    .map(([, args]) => args);

const renderCard = () => render(<FolderGitCard projectId={WEB.id} isInitiallyOpen={false} />);

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await answerFolderLease();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace: WORKSPACE });
  await insertProject({ db, project: WEB });
  useAppStore.setState({
    workspaces: [WORKSPACE],
    projects: [WEB],
    folderPurpose: { [WEB.id]: 'code' },
    folderGit: { [WEB.id]: probeOf({ state: 'none' }) },
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Track with git', () => {
  it('reviews the first commit in place, with secrets always left out', async () => {
    stubStoryInvoke({ folder_git_first_commit_plan: () => PLAN });
    renderCard();

    fireEvent.click(screen.getByRole('button', { name: 'Track with git' }));

    const flow = await screen.findByRole('region', { name: 'Track acme-web with git' });
    expect(screen.queryByRole('dialog')).toBeNull();
    await within(flow).findByText('214 files in the first commit');
    within(flow).getByText(/as Dana Reyes <dana@acme\.dev> from your git settings/);
    expect(within(flow).queryByRole('checkbox', { name: 'Commit .env' })).toBeNull();
    expect(within(flow).queryByRole('checkbox', { name: 'Commit src/' })).toBeNull();
    within(flow).getByText('looks like secrets, always left out');

    fireEvent.click(within(flow).getByRole('checkbox', { name: 'Commit node_modules/' }));

    within(flow).getByText('1,418 files in the first commit');
  });

  it('makes the first commit with what was ticked and says the folder is tracked', async () => {
    const probes = [probeOf({ state: 'tracked' })];
    stubStoryInvoke({
      folder_git_first_commit_plan: () => PLAN,
      folder_git_make_first_commit: () => ({
        rootPath: WEB_PATH,
        branch: 'main',
        commit: 'a1b2c3d',
        files: 1419,
      }),
      folder_git_probe: () => probes[0],
    });
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'Track with git' }));
    const flow = await screen.findByRole('region', { name: 'Track acme-web with git' });
    await within(flow).findByText('214 files in the first commit');
    fireEvent.click(within(flow).getByRole('checkbox', { name: 'Commit node_modules/' }));

    fireEvent.click(within(flow).getByRole('button', { name: 'Make the first commit' }));

    await screen.findByText('acme-web is tracked with git.');
    expect(invoked('folder_git_make_first_commit')).toEqual([
      { args: { path: WEB_PATH, include: ['node_modules/'] } },
    ]);
    expect(useAppStore.getState().projects[0]?.kind).toBe('folder');
    expect(await screen.findByText('1 commit, on this Mac only.')).toBeDefined();
    screen.getByText('In the folder');
    expect(screen.queryByRole('button', { name: 'Track with git' })).toBeNull();
    screen.getByRole('button', { name: 'Publish' });
    screen.getByRole('button', { name: 'Work on branches' });
  });

  it("shows git's message when the first commit fails and keeps the folder plain", async () => {
    stubStoryInvoke({
      folder_git_first_commit_plan: () => PLAN,
      folder_git_make_first_commit: () => {
        throw new Error('git failed: unable to index file src/locked.ts');
      },
    });
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'Track with git' }));
    const flow = await screen.findByRole('region', { name: 'Track acme-web with git' });
    await within(flow).findByText('214 files in the first commit');

    fireEvent.click(within(flow).getByRole('button', { name: 'Make the first commit' }));

    expect((await within(flow).findByRole('alert')).textContent).toContain(
      'unable to index file src/locked.ts',
    );
    expect(useAppStore.getState().projects[0]?.kind).toBe('folder');
    within(flow).getByRole('button', { name: 'Make the first commit' });
  });

  it('names a project inside the project, and cannot commit when nothing else is there', async () => {
    stubStoryInvoke({
      folder_git_first_commit_plan: () => ({
        ...PLAN,
        nested: ['app'],
        entries: [{ ...entry({ key: 'app/', kind: 'repository', files: 40 }), canToggle: false }],
      }),
    });
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'Track with git' }));

    const flow = await screen.findByRole('region', { name: 'Track acme-web with git' });
    await within(flow).findByText('app has its own git and stays here');
    expect(within(flow).getByRole('button', { name: 'Make the first commit' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('offers git for an empty repository', () => {
    useAppStore.setState({ folderGit: { [WEB.id]: probeOf({ state: 'empty' }) } });
    renderCard();

    screen.getByText('No commits yet.');
    screen.getByRole('button', { name: 'Track with git' });
  });

  it('opens the publish form in place for a folder that is not online', async () => {
    stubStoryInvoke({ folder_git_publish_plan: () => ({ ...PLAN, start: 'changes' }) });
    useAppStore.setState({
      folderGit: { [WEB.id]: probeOf({ state: 'tracked' }) },
      githubStatus: { mode: 'gh-cli', available: true, user: 'dana-reyes', scopes: [] },
    });
    renderCard();

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

    const panel = await screen.findByRole('region', { name: 'Publish acme-web' });
    expect(await within(panel).findByText(/^214 files go online/)).toBeDefined();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('says why it cannot work on branches yet, in one line', async () => {
    useAppStore.setState({
      folderGit: { [WEB.id]: probeOf({ state: 'tracked' }) },
      workOnBranches: async () => {
        throw new Error('3 files are not committed.');
      },
    });
    renderCard();

    fireEvent.click(screen.getByRole('button', { name: 'Work on branches' }));

    expect((await screen.findByRole('alert')).textContent).toBe('3 files are not committed.');
    screen.getByRole('button', { name: 'Work on branches' });
  });

  it('brings a repository that is not online back to its folder', async () => {
    useAppStore.setState({
      projects: [{ ...WEB, kind: 'repo' }],
      folderGit: { [WEB.id]: { ...probeOf({ state: 'tracked' }), commitCount: 3 } },
      prepareFolderVersions: vi.fn(async () => undefined),
    });
    renderCard();
    screen.getByText('On branches');

    fireEvent.click(screen.getByRole('button', { name: 'Keep editing in place' }));

    await waitFor(() => expect(useAppStore.getState().projects[0]?.kind).toBe('folder'));
    screen.getByText('In the folder');
  });

  it('draws nothing until git was read', () => {
    useAppStore.setState({ folderGit: {} });
    renderCard();

    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText('In the folder')).toBeNull();
  });
});
