// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { aProject, aWorkspace } from '@goodboy/types/testing';
import type { FirstCommitEntry } from '@goodboy/types';
import type {
  HistorySecret,
  PublishPlan,
  SecretVersion,
} from '../../../shared/lib/folderPublish/publishPlan';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import type {
  PublishProjectParams,
  PublishResult,
} from '../../../store/slices/bootstrap/publishProject/publishTypes';
import { ToastProvider } from '../../../shared/components/Toast';
import { PublishPanel } from './index';

const workspace = aWorkspace({ name: 'Harborline', slug: 'harborline' });
const project = aProject({
  workspaceId: workspace.id,
  name: 'harborline',
  kind: 'folder',
  rootPath: '/work/harborline',
});
const REPO_URL = 'https://github.com/dana-reyes/harborline';
const ADDRESS = 'git@gitlab.example.com:dana/harborline.git';

const connected = {
  available: true,
  mode: 'gh-cli',
  user: 'dana-reyes',
  scopes: [],
  scoped: false,
} as const;

type EntryParams = Partial<FirstCommitEntry> & Pick<FirstCommitEntry, 'key'>;

const entryOf = ({ key, ...rest }: EntryParams): FirstCommitEntry => ({
  key,
  kind: 'included',
  files: 1,
  sample: [key],
  isLeftOut: false,
  canToggle: true,
  isChanged: false,
  ignore: [],
  ...rest,
});

const PLAN: PublishPlan = {
  rootPath: project.rootPath,
  start: 'no_git',
  branch: 'main',
  author: { name: 'Dana Reyes', email: 'dana@example.com', isFallback: false },
  entries: [
    entryOf({ key: 'src/', files: 22 }),
    entryOf({ key: 'notes.txt' }),
    entryOf({ key: '.env', kind: 'secret', isLeftOut: true, canToggle: false }),
    entryOf({ key: 'node_modules/', kind: 'dependencies', files: 900, isLeftOut: true }),
  ],
  hasIgnoreFile: false,
  secretsInHistory: [],
  nested: ['app'],
  listId: 'first',
  settledCommit: null,
};

const COMMIT = 'c'.repeat(40);

let useAppStore: StoryStore;
let plan: PublishPlan;
let answers: PublishResult[];
let asked: PublishProjectParams[];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  plan = PLAN;
  answers = [{ kind: 'published', remoteUrl: REPO_URL }];
  asked = [];
  stubStoryInvoke({ folder_git_publish_plan: () => plan });
  useAppStore.setState({
    workspaces: [workspace],
    projects: [project],
    githubStatus: connected,
    publishProject: async (params) => {
      asked.push(params);
      const answer = answers.shift();
      if (answer === undefined) {
        throw new Error('no answer left for this publish');
      }
      return answer;
    },
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const renderPanel = () => {
  const onPublished = vi.fn();
  render(
    <ToastProvider>
      <PublishPanel project={project} onPublished={onPublished} onCancel={vi.fn()} />
    </ToastProvider>,
  );
  return { onPublished };
};

const FILES_LINE = '23 files go online. 2 left out: .env, node_modules';

const pickPrivate = async () => {
  await screen.findByText(FILES_LINE);
  fireEvent.click(screen.getByRole('tab', { name: 'Private' }));
};

const publish = () => fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

const useAddress = async (address = ADDRESS) => {
  await screen.findByText(FILES_LINE);
  fireEvent.click(screen.getByRole('tab', { name: 'Use an existing repository' }));
  fireEvent.change(screen.getByLabelText('Repository address'), { target: { value: address } });
};

describe('PublishPanel', () => {
  it('shows what goes online and waits for a visibility before it can publish', async () => {
    const { onPublished } = renderPanel();

    screen.getByRole('region', { name: 'Publish harborline' });
    await screen.findByText(FILES_LINE);
    screen.getByText('app has its own git and stays here');
    screen.getByText('Pick who can see the repository.');
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();

    await pickPrivate();
    publish();

    await waitFor(() => expect(onPublished).toHaveBeenCalledOnce());
    expect(asked).toEqual([
      {
        projectId: project.id,
        remote: {
          kind: 'github',
          name: 'harborline',
          visibility: 'private',
          owner: 'dana-reyes',
        },
        plan: PLAN,
        include: [],
        leaveOut: [],
        lookedAt: [],
      },
    ]);
    await screen.findByText('harborline is published.');
    screen.getByText('New sessions work on their own branch.');
    screen.getByRole('button', { name: 'Open on GitHub' });
  });

  it('lists the files, left out first, and lets only new ones be changed', async () => {
    renderPanel();
    await pickPrivate();
    fireEvent.click(screen.getByRole('button', { name: 'Show files' }));

    const rows = [...screen.getByRole('list', { name: 'What goes online' }).children];
    expect(rows.map((row) => row.textContent)).toEqual([
      '.envlooks like secrets, always left out',
      'node_modules/900 files, left out',
      'src/22 files',
      'notes.txt1 file',
    ]);
    expect(screen.queryByRole('checkbox', { name: 'Commit .env' })).toBeNull();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Commit notes.txt' }));
    screen.getByText('22 files go online. 3 left out: .env, node_modules and 1 more');
    publish();

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]?.leaveOut).toEqual(['notes.txt']);
  });

  it('goes on from the address after a failed push, with one button', async () => {
    answers = [
      { kind: 'failed', step: 'push', message: 'Permission denied', remoteUrl: REPO_URL },
      { kind: 'published', remoteUrl: REPO_URL },
    ];
    const { onPublished } = renderPanel();
    await pickPrivate();
    publish();

    await screen.findByText('Publishing main failed');
    screen.getByText('The repository was created, so its address is filled in. Permission denied');
    expect(screen.queryByRole('button', { name: 'Details' })).toBeNull();
    expect(screen.getByLabelText('Repository address')).toHaveProperty('value', REPO_URL);
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();

    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(onPublished).toHaveBeenCalledOnce());
    expect(asked[1]).toMatchObject({ remote: { kind: 'address', url: REPO_URL } });
    expect(asked[1]?.from).toBeUndefined();
  });

  it('retries with only the choices that the new list still offers', async () => {
    answers = [
      {
        kind: 'failed',
        step: 'push',
        message: 'Permission denied',
        remoteUrl: REPO_URL,
        commit: COMMIT,
      },
      { kind: 'published', remoteUrl: REPO_URL },
    ];
    const { onPublished } = renderPanel();
    await pickPrivate();
    fireEvent.click(screen.getByRole('button', { name: 'Show files' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Commit notes.txt' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Commit node_modules/' }));
    plan = {
      ...PLAN,
      start: 'changes',
      listId: 'second',
      settledCommit: COMMIT,
      entries: [
        entryOf({ key: 'src/', files: 22, canToggle: false }),
        entryOf({ key: 'node_modules/', files: 900, canToggle: false }),
        entryOf({ key: '.env', kind: 'secret', isLeftOut: true, canToggle: false }),
      ],
    };
    publish();

    await screen.findByText('Publishing main failed');
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(onPublished).toHaveBeenCalledOnce());
    expect(asked[0]).toMatchObject({ include: ['node_modules/'], leaveOut: ['notes.txt'] });
    expect(asked[1]).toMatchObject({ plan, include: [], leaveOut: [], commit: COMMIT });
  });

  it('keeps a choice that the new list still offers', async () => {
    answers = [
      { kind: 'failed', step: 'create', message: 'No network', remoteUrl: null },
      { kind: 'published', remoteUrl: REPO_URL },
    ];
    const { onPublished } = renderPanel();
    await pickPrivate();
    fireEvent.click(screen.getByRole('button', { name: 'Show files' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Commit notes.txt' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Commit node_modules/' }));
    publish();

    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(onPublished).toHaveBeenCalledOnce());
    expect(asked[1]).toMatchObject({ include: ['node_modules/'], leaveOut: ['notes.txt'] });
  });

  it('asks again when the files changed after the commit, and never sends them with Retry', async () => {
    answers = [
      {
        kind: 'failed',
        step: 'push',
        message: 'Permission denied',
        remoteUrl: REPO_URL,
        commit: COMMIT,
      },
      { kind: 'published', remoteUrl: REPO_URL },
    ];
    renderPanel();
    await pickPrivate();
    plan = {
      ...PLAN,
      start: 'changes',
      listId: 'second',
      entries: [entryOf({ key: 'src/', files: 23, canToggle: false }), entryOf({ key: 'pay.md' })],
    };
    publish();

    await screen.findByText('Publishing main failed');
    await screen.findByText(
      'The files changed since you looked. Check the list, then press Publish.',
    );
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    screen.getByText('pay.md');
    publish();

    await waitFor(() => expect(asked).toHaveLength(2));
    expect(asked[1]?.plan.listId).toBe('second');
    expect(asked[1]?.commit).toBeUndefined();
  });

  it('says that nothing went online when a commit came in before the push', async () => {
    const changed = { ...PLAN, listId: 'second', entries: [entryOf({ key: 'pay.md' })] };
    answers = [
      { kind: 'changed', plan: changed, wasCommitted: true, remoteUrl: REPO_URL },
      { kind: 'published', remoteUrl: REPO_URL },
    ];
    renderPanel();
    await pickPrivate();
    publish();

    await screen.findByText(
      'Nothing went online, because harborline changed meanwhile. Check the list, then press Publish.',
    );
    screen.getByText('pay.md');
    publish();

    await waitFor(() => expect(asked).toHaveLength(2));
    expect(asked[1]?.remote).toEqual({ kind: 'address', url: REPO_URL });
  });

  it('retries only the last write when main is already online', async () => {
    answers = [
      { kind: 'failed', step: 'finish', message: 'disk full', remoteUrl: REPO_URL },
      { kind: 'published', remoteUrl: REPO_URL },
    ];
    renderPanel();
    await pickPrivate();
    publish();

    await screen.findByText('harborline is online. Press Retry to finish.');
    expect(screen.getByLabelText('Repository address')).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(asked).toHaveLength(2));
    expect(asked[1]?.from).toBe('finish');
  });

  it('says that nothing went online when the answer changed and the list is the same', async () => {
    answers = [
      { kind: 'changed', plan: PLAN, wasCommitted: false, remoteUrl: null },
      { kind: 'published', remoteUrl: REPO_URL },
    ];
    renderPanel();
    await pickPrivate();
    publish();

    await screen.findByText(
      'The files changed since you looked. Check the list, then press Publish.',
    );
    publish();

    await waitFor(() => expect(asked).toHaveLength(2));
    await screen.findByText('harborline is published.');
  });

  it('keeps a long answer of git behind Details and says that the repository is there', async () => {
    const message = 'remote: Permission denied\nfatal: the push was refused';
    answers = [{ kind: 'failed', step: 'push', message, remoteUrl: REPO_URL }];
    renderPanel();
    await pickPrivate();
    publish();

    await screen.findByText('The repository was created, so its address is filled in.');
    screen.getByRole('button', { name: 'Details' });
  });

  it('says in one line what is missing before it can publish, and nothing once it can', async () => {
    plan = {
      ...PLAN,
      author: { ...PLAN.author, isFallback: true },
      historySecrets: [secretOf({ path: '.npmrc' }), secretOf({ path: 'app/.npmrc' })],
    };
    renderPanel();
    await screen.findByText(FILES_LINE);

    screen.getByText('Pick who can see the repository.');
    fireEvent.change(screen.getByLabelText('Repository name'), { target: { value: '' } });
    screen.getByText('Name the repository.');
    fireEvent.change(screen.getByLabelText('Repository name'), { target: { value: 'harborline' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Use an existing repository' }));
    screen.getByText('Type the address of the repository.');
    fireEvent.change(screen.getByLabelText('Repository address'), { target: { value: ADDRESS } });
    screen.getByText('2 files to look at.');
    tick({ path: '.npmrc' });
    screen.getByText('1 file to look at.');
    tick({ path: 'app/.npmrc' });
    screen.getByText('Type your name and email.');
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Mara Quint' } });
    fireEvent.change(screen.getByLabelText('Your email'), {
      target: { value: 'mara@example.com' },
    });

    screen.getByRole('button', { name: 'Publish' });
    expect(document.querySelector('[data-slot="form-actions"] p')).toBeNull();
  });

  it('offers no Retry for a repository that has files, and publishes to another one', async () => {
    const message = 'This repository already has files. Pick an empty one.';
    answers = [
      { kind: 'failed', step: 'check', message, remoteUrl: null },
      { kind: 'published', remoteUrl: ADDRESS },
    ];
    renderPanel();
    await useAddress('git@gitlab.example.com:dana/full.git');
    publish();

    await screen.findByText(message);
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();

    await useAddress(` ${ADDRESS} `);
    publish();

    await screen.findByRole('button', { name: 'Open repository' });
    expect(asked[1]).toMatchObject({ remote: { kind: 'address', url: ADDRESS } });
  });

  it('shows the new list when the files changed since the person looked', async () => {
    const changed = { ...PLAN, listId: 'second', entries: [entryOf({ key: 'src/', files: 30 })] };
    answers = [{ kind: 'changed', plan: changed, wasCommitted: false, remoteUrl: null }];
    renderPanel();
    await pickPrivate();
    publish();

    await screen.findByText(
      'The files changed since you looked. Check the list, then press Publish.',
    );
    screen.getByText('30 files go online.');
    screen.getByRole('list', { name: 'What goes online' });
    screen.getByRole('button', { name: 'Publish' });
  });

  it('asks for a name and an email only when git has none', async () => {
    plan = { ...PLAN, author: { ...PLAN.author, isFallback: true } };
    renderPanel();
    await pickPrivate();
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();

    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Mara Quint' } });
    fireEvent.change(screen.getByLabelText('Your email'), {
      target: { value: 'mara@example.com' },
    });
    publish();

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]?.author).toEqual({ name: 'Mara Quint', email: 'mara@example.com' });
  });

  it('fills in an address the folder already has', async () => {
    useAppStore.setState({
      folderGit: {
        [project.id]: {
          path: project.rootPath,
          state: 'tracked',
          rootPath: project.rootPath,
          branch: 'main',
          commitCount: 3,
          remoteUrl: ADDRESS,
          hasRemoteBranch: false,
        },
      },
    });
    renderPanel();

    expect(await screen.findByLabelText('Repository address')).toHaveProperty('value', ADDRESS);
  });

  it('says why the files could not be read and reads them again', async () => {
    let isBroken = true;
    stubStoryInvoke({
      folder_git_publish_plan: () => {
        if (isBroken) {
          throw new Error('git could not read this folder');
        }
        return PLAN;
      },
    });
    renderPanel();

    await screen.findByText('git could not read this folder');
    isBroken = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByText(FILES_LINE);
  });

  it('shows a name problem and takes the button away until the name is valid', async () => {
    renderPanel();
    await pickPrivate();

    fireEvent.change(screen.getByLabelText('Repository name'), { target: { value: 'my game' } });
    screen.getByRole('alert');
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();

    fireEvent.change(screen.getByLabelText('Repository name'), { target: { value: 'my-game' } });
    screen.getByRole('button', { name: 'Publish' });
  });
});

describe('PublishPanel without GitHub', () => {
  const absent = { available: true, mode: 'absent', scopes: [], scoped: false } as const;
  const missing = { available: false, mode: 'absent', scopes: [], scoped: false } as const;

  it('offers the sign in of GitHub in place when nobody is signed in', async () => {
    stubStoryInvoke({ folder_git_publish_plan: () => plan, gh_status: absent });
    useAppStore.setState({ githubStatus: absent });
    renderPanel();

    await screen.findByRole('button', { name: 'Sign in to GitHub' });
    expect(screen.queryByLabelText('Repository name')).toBeNull();
  });

  it('starts on the existing repository when the command line tool is missing', async () => {
    useAppStore.setState({ githubStatus: missing });
    renderPanel();

    await screen.findByText(FILES_LINE);
    screen.getByLabelText('Repository address');
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
  });

  it('offers to install it in place, and the form follows once GitHub is signed in', async () => {
    let status: unknown = missing;
    stubStoryInvoke({
      folder_git_publish_plan: () => plan,
      gh_status: () => status,
      gh_install_way: 'homebrew',
    });
    useAppStore.setState({ githubStatus: missing });
    renderPanel();
    fireEvent.click(screen.getByRole('tab', { name: 'Create on GitHub' }));

    await screen.findByText('brew install gh');
    status = connected;
    fireEvent.click(screen.getByRole('button', { name: 'Check again' }));

    await screen.findByText('Connected as dana-reyes');
    screen.getByLabelText('Repository name');
  });

  it('reads the status when it is not known yet', async () => {
    stubStoryInvoke({
      folder_git_publish_plan: () => plan,
      gh_status: { ...connected, user: 'mara-quint' },
    });
    useAppStore.setState({ githubStatus: null });
    renderPanel();

    await screen.findByText('Connected as mara-quint');
  });
});

type VersionParams = Partial<SecretVersion> & Pick<SecretVersion, 'blob'>;

const versionOf = ({ blob, ...rest }: VersionParams): SecretVersion => ({
  blob,
  commit: 'a1b2c3d'.padEnd(40, '0'),
  date: new Date(2026, 2, 12, 12).getTime() / 1000,
  title: 'Add registry',
  held: null,
  hint: null,
  ...rest,
});

type SecretParams = {
  readonly path: string;
  readonly versions?: ReadonlyArray<SecretVersion>;
};

const secretOf = ({ path, versions = [versionOf({ blob: `blob-${path}` })] }: SecretParams) =>
  ({ path, versions }) satisfies HistorySecret;

const tick = ({ path }: SecretParams) =>
  fireEvent.click(screen.getByRole('checkbox', { name: `No secret in it: ${path}` }));

describe('PublishPanel with secret names in earlier commits', () => {
  it('asks to look at a file, shows its text and sends what was looked at', async () => {
    const versions = [
      versionOf({ blob: 'b2', commit: null, date: null, title: null }),
      versionOf({ blob: 'b1', hint: { kind: 'line', line: 3 } }),
    ];
    plan = { ...PLAN, historySecrets: [secretOf({ path: '.npmrc', versions })] };
    const asks: unknown[] = [];
    stubStoryInvoke({
      folder_git_publish_plan: () => plan,
      worktree_file_sides: (args: unknown) => {
        asks.push(args);
        return { old: null, new: '_authToken=${NPM_TOKEN}', too_large: false };
      },
    });
    renderPanel();
    await pickPrivate();

    screen.getByText('1 file in earlier commits may hold a secret');
    screen.getByText('Not in a commit yet');
    screen.getByText('Line 3 sets a password or token.');
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
    const line = 'a1b2c3d, Mar 12, 2026, Add registry';
    fireEvent.click(screen.getByRole('button', { name: `Show text of .npmrc, ${line}` }));
    await screen.findByText('_authToken=${NPM_TOKEN}');
    expect(asks).toEqual([
      expect.objectContaining({ path: '.npmrc', newRev: versions[1]?.commit }),
    ]);

    tick({ path: '.npmrc' });
    publish();

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]?.lookedAt).toEqual([{ path: '.npmrc', blobs: ['b2', 'b1'] }]);
  });

  it('waits for every file, counts them and forgets the ticks when it is opened again', async () => {
    const paths = Array.from({ length: 12 }, (_, index) => `app${index + 1}/.npmrc`);
    plan = { ...PLAN, historySecrets: paths.map((path) => secretOf({ path })) };
    renderPanel();
    await pickPrivate();

    screen.getByText('12 files in earlier commits may hold a secret');
    paths.slice(1).forEach((path) => tick({ path }));
    screen.getByText('11 of 12 ticked');
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
    tick({ path: 'app1/.npmrc' });
    screen.getByRole('button', { name: 'Publish' });

    cleanup();
    renderPanel();
    await pickPrivate();
    screen.getByText('0 of 12 ticked');
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
  });

  it('a real key in an earlier commit is the only thing to read, with nothing to tick', async () => {
    const held = versionOf({ blob: 'b1', held: 'private_key' });
    plan = {
      ...PLAN,
      historySecrets: [
        ...Array.from({ length: 12 }, (_, index) => secretOf({ path: `app${index + 1}/.npmrc` })),
        secretOf({
          path: 'deploy/id_rsa',
          versions: [versionOf({ blob: 'b2', commit: null }), held],
        }),
      ],
    };
    renderPanel();
    await pickPrivate();

    screen.getByText('1 file in earlier commits holds a key');
    screen.getByText('Holds a private key');
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.queryByText(/may hold a secret/)).toBeNull();
    expect(screen.queryByText(/to look at/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Check again' })).toBeNull();
  });

  it('a key that is in no commit asks to take it out, and the file can be looked at after', async () => {
    const clean = versionOf({ blob: 'b1' });
    const held = versionOf({ blob: 'b2', commit: null, date: null, title: null, held: 'token' });
    plan = { ...PLAN, historySecrets: [secretOf({ path: '.npmrc', versions: [held, clean] })] };
    renderPanel();
    await pickPrivate();

    screen.getByText('1 file holds a key');
    screen.getByText("It can't go online. Take the key out of the file, then check again.");
    expect(screen.queryByText(/new folder/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
    plan = { ...PLAN, historySecrets: [secretOf({ path: '.npmrc', versions: [clean] })] };
    fireEvent.click(screen.getByRole('button', { name: 'Check again' }));

    await screen.findByText('1 file in earlier commits may hold a secret');
    expect(screen.queryByText('1 file holds a key')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
    tick({ path: '.npmrc' });
    screen.getByRole('button', { name: 'Publish' });
  });

  it('shows a failed push after the ticks, keeps them, and drops the one that changed', async () => {
    const first = secretOf({ path: '.npmrc' });
    plan = { ...PLAN, historySecrets: [first] };
    answers = [
      {
        kind: 'failed',
        step: 'push',
        message: 'Permission denied',
        remoteUrl: REPO_URL,
        commit: COMMIT,
        lookedAt: [{ path: 'secrets.yaml', blobs: ['blob-secrets.yaml'] }],
      },
      { kind: 'failed', step: 'push', message: 'Permission denied', remoteUrl: REPO_URL },
    ];
    renderPanel();
    await pickPrivate();
    tick({ path: '.npmrc' });
    plan = {
      ...PLAN,
      listId: 'second',
      settledCommit: COMMIT,
      historySecrets: [first, secretOf({ path: 'secrets.yaml' })],
    };
    publish();

    await screen.findByText('Publishing main failed');
    await screen.findByText('2 of 2 ticked');
    plan = {
      ...plan,
      listId: 'third',
      settledCommit: null,
      historySecrets: [secretOf({ path: '.npmrc', versions: [versionOf({ blob: 'new' })] })],
    };
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'No secret in it: .npmrc' })).toHaveProperty(
        'checked',
        false,
      ),
    );
    screen.getByText('Publishing main failed');
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
  });
});
