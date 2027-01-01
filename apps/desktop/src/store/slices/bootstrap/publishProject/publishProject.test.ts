import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject, insertWorkspace, setSetting } from '@goodboy/db';
import {
  brandId,
  type FirstCommitStart,
  type Project,
  type ProjectId,
  type WorkspaceId,
} from '@goodboy/types';
import { TEST_NOW } from '@goodboy/types/testing';
import type { LookedAt, PublishPlan } from '../../../../shared/lib/folderPublish/publishPlan';
import type { PushOutcome } from '../../../../shared/lib/folderPublish/pushAgreedCommit';
import { answerFolderLease } from '../../../../test/answerFolderLease';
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
} from '../../../storyHarness';
import { bootstrapPhaseKey, freshBootstrapPhase, serializeBootstrapPhase } from '../phase';
import type { PublishProjectParams, PublishRemote, PublishResult } from './publishTypes';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../../features/chat/turn', async () =>
  (await import('../../../storyHarness')).turnModuleMock(),
);
vi.mock('../../../../features/permissions/permissions', async () =>
  (await import('../../../storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../../features/providers/providers', async () =>
  (await import('../../../storyHarness')).providersModuleMock(),
);
vi.mock('../../../../features/providers/routing', async () =>
  (await import('../../../storyHarness')).routingModuleMock(),
);
vi.mock('../../../../features/budget/budget', async () =>
  (await import('../../../storyHarness')).budgetModuleMock(),
);
vi.mock('../../../../features/workflows/workflows', async () =>
  (await import('../../../storyHarness')).workflowsModuleMock(),
);
vi.mock('../../../../features/worktree/worktree', async () =>
  (await import('../../../storyHarness')).worktreeModuleMock(),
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

const REPO_URL = 'https://github.com/dana-reyes/harborline';
const OLD_URL = 'https://example.com/acme/old-harborline.git';

const ON_GITHUB: PublishRemote = {
  kind: 'github',
  name: 'harborline',
  visibility: 'private',
  owner: 'dana-reyes',
};

type PlanParams = {
  readonly files?: number;
  readonly start?: FirstCommitStart;
  readonly settledCommit?: string | null;
};

const planOf = ({
  files = 23,
  start = 'no_git',
  settledCommit = null,
}: PlanParams = {}): PublishPlan => ({
  rootPath: ROOT,
  start,
  branch: 'main',
  author: { name: 'Dana Reyes', email: 'dana@example.com', isFallback: false },
  entries: [
    {
      key: 'src/',
      kind: 'included',
      files,
      sample: ['src/boats.ts'],
      isLeftOut: false,
      canToggle: true,
      isChanged: false,
      ignore: [],
    },
  ],
  hasIgnoreFile: false,
  secretsInHistory: [],
  nested: [],
  listId: `${start}:${files}`,
  settledCommit,
});

const UP: PushOutcome = { kind: 'published', branch: 'main', sha: 'abc1234' };
const REFUSED: PushOutcome = { kind: 'failed', step: 'push', message: 'Permission denied' };

type Wire = {
  readonly calls: string[];
  plan: PublishPlan;
  outcome: PushOutcome;
  origin: string | null;
  linkError: string | null;
  isChangedAtCommit: boolean;
  refusal: string | null;
  readonly committedLists: string[];
  readonly pushed: string[];
  readonly pushedLooks: ReadonlyArray<LookedAt>[];
};

let wire: Wire;

type CommitArgs = {
  readonly args: {
    readonly message: string;
    readonly listId: string;
    readonly lookedAt: ReadonlyArray<LookedAt>;
  };
};

type PushArgs = {
  readonly commit: string;
  readonly lookedAt: ReadonlyArray<LookedAt>;
};

const LOOKED: LookedAt = { path: '.npmrc', blobs: ['b1', 'b2'] };
const TICKED: LookedAt = { path: 'config/secrets.yaml', blobs: ['b3'] };

type UnlinkArgs = {
  readonly remoteUrl: string;
  readonly previousUrl: string | null;
};

type PublishParams = Partial<PublishProjectParams>;

const publish = (params: PublishParams = {}): Promise<PublishResult> =>
  useAppStore.getState().publishProject({
    projectId: HARBORLINE,
    remote: ON_GITHUB,
    plan: planOf(),
    include: [],
    leaveOut: [],
    lookedAt: [],
    ...params,
  });

const answerGit = (): void =>
  stubStoryInvoke({
    folder_git_publish_plan: () => wire.plan,
    folder_git_commit_all: ({ args }: CommitArgs) => {
      if (wire.isChangedAtCommit) {
        wire.plan = planOf({ files: 24 });
        throw { kind: 'list_changed', message: 'The files changed since you looked.' };
      }
      if (wire.refusal !== null) {
        throw new Error(wire.refusal);
      }
      wire.calls.push(`commit ${args.message}`);
      wire.committedLists.push(args.listId);
      wire.plan = planOf({ start: 'changes', settledCommit: 'abc1234' });
      return {
        rootPath: ROOT,
        branch: 'main',
        commit: 'abc1234',
        files: 23,
        lookedAt: [...args.lookedAt, TICKED],
      };
    },
    gh_run: ({ args }: { readonly args: ReadonlyArray<string> }) => {
      if (args[1] === 'create') {
        wire.calls.push('create');
        return { stdout: `${REPO_URL}\n`, stderr: '', exitCode: 0 };
      }
      return {
        stdout: JSON.stringify({
          nameWithOwner: 'dana-reyes/harborline',
          url: REPO_URL,
          sshUrl: '',
          isPrivate: true,
        }),
        stderr: '',
        exitCode: 0,
      };
    },
    project_link_remote: ({ remoteUrl }: { readonly remoteUrl: string }) => {
      if (wire.linkError !== null) {
        throw new Error(wire.linkError);
      }
      const previousUrl = wire.origin;
      wire.origin = remoteUrl;
      wire.calls.push(`link ${remoteUrl}`);
      return { remoteUrl, added: previousUrl !== remoteUrl, previousUrl };
    },
    project_publish_main: ({ commit, lookedAt }: PushArgs) => {
      wire.calls.push('push');
      wire.pushed.push(commit);
      wire.pushedLooks.push(lookedAt);
      return wire.outcome;
    },
    project_unlink_remote: ({ remoteUrl, previousUrl }: UnlinkArgs) => {
      wire.origin = wire.origin === remoteUrl ? previousUrl : wire.origin;
      wire.calls.push('unlink');
      return null;
    },
    project_git_status: {
      state: 'ready',
      branch: 'main',
      headSubject: 'Initial commit',
      upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
      workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
      upstream: 'origin/main',
      inProgress: null,
    },
    repo_identity: { rootCommits: ['abc1234'], remoteUrl: REPO_URL },
    folder_git_probe: {
      path: ROOT,
      state: 'tracked',
      rootPath: ROOT,
      branch: 'main',
      commitCount: 1,
      remoteUrl: REPO_URL,
      hasRemoteBranch: true,
    },
  });

beforeEach(async () => {
  await resetStoryStore();
  await answerFolderLease();
  await seed({ kind: 'folder' });
  wire = {
    calls: [],
    plan: planOf(),
    outcome: UP,
    origin: null,
    linkError: null,
    isChangedAtCommit: false,
    refusal: null,
    committedLists: [],
    pushed: [],
    pushedLooks: [],
  };
  answerGit();
});

describe('publishProject', () => {
  it('commits, creates, links and pushes, and only then works on branches', async () => {
    expect(await publish()).toEqual({ kind: 'published', remoteUrl: REPO_URL });

    expect(wire.calls).toEqual(['commit Initial commit', 'create', `link ${REPO_URL}`, 'push']);
    expect(kindInStore()).toBe('repo');
    expect(await storedPlace()).toEqual({
      kind: 'repo',
      root_path: ROOT,
      remote_url: REPO_URL,
      git: null,
    });
  });

  it('names a later commit after the project', async () => {
    wire.plan = planOf({ start: 'changes' });

    await publish({ plan: wire.plan });

    expect(wire.calls[0]).toBe('commit Update harborline');
  });

  it('retry does not create twice', async () => {
    wire.outcome = REFUSED;
    const failed = await publish();
    expect(failed).toEqual({
      kind: 'failed',
      step: 'push',
      message: 'Permission denied',
      remoteUrl: REPO_URL,
      commit: 'abc1234',
      lookedAt: [TICKED],
    });
    expect(kindInStore()).toBe('folder');

    wire.outcome = UP;
    const retried = await publish({
      remote: { kind: 'address', url: REPO_URL },
      plan: wire.plan,
      commit: 'abc1234',
    });

    expect(retried.kind).toBe('published');
    expect(wire.calls.filter((call) => call === 'create')).toHaveLength(1);
    expect(wire.committedLists).toEqual(['no_git:23']);
    expect(wire.pushed).toEqual(['abc1234', 'abc1234']);
  });

  it('a typo, a refused push and a full repository leave no link', async () => {
    const remote: PublishRemote = {
      kind: 'address',
      url: 'https://example.com/acme/harborlin.git',
    };

    wire.outcome = { kind: 'failed', step: 'check', message: 'repository not found' };
    expect(await publish({ remote })).toMatchObject({ step: 'check', remoteUrl: remote.url });
    expect(wire.origin).toBeNull();

    wire.outcome = REFUSED;
    expect(await publish({ remote, plan: wire.plan })).toMatchObject({
      step: 'push',
      remoteUrl: remote.url,
    });
    expect(wire.origin).toBeNull();

    wire.outcome = { kind: 'remote-has-main', branch: 'main' };
    expect(await publish({ remote, plan: wire.plan })).toEqual({
      kind: 'failed',
      step: 'check',
      message: 'This repository already has files. Pick an empty one.',
      remoteUrl: null,
      commit: 'abc1234',
      lookedAt: [TICKED],
    });
    expect(wire.origin).toBeNull();
    expect(await storedPlace()).toMatchObject({ kind: 'folder', remote_url: null });
  });

  it('an older link comes back', async () => {
    wire.origin = OLD_URL;
    wire.outcome = REFUSED;

    await publish();

    expect(wire.calls).toContain('unlink');
    expect(wire.origin).toBe(OLD_URL);
  });

  it('a link that was there before stays', async () => {
    wire.origin = OLD_URL;
    wire.outcome = REFUSED;

    await publish({ remote: { kind: 'address', url: OLD_URL } });

    expect(wire.calls).not.toContain('unlink');
    expect(wire.origin).toBe(OLD_URL);
  });

  it('a secret in an earlier commit stops before anything is made', async () => {
    wire.refusal = '.env is in an earlier commit and would go online.';

    expect(await publish()).toEqual({
      kind: 'failed',
      step: 'commit',
      message: '.env is in an earlier commit and would go online.',
      remoteUrl: null,
    });
    expect(wire.calls).toEqual([]);
  });

  it('tells the push what the person looked at, and what they ticked in the list', async () => {
    await publish({ lookedAt: [LOOKED] });

    expect(wire.pushedLooks).toEqual([[LOOKED, TICKED]]);
  });

  it('files that changed since the list was shown stop it and come back with the new list', async () => {
    wire.plan = planOf({ files: 24 });

    expect(await publish()).toEqual({
      kind: 'changed',
      plan: wire.plan,
      wasCommitted: false,
      remoteUrl: null,
    });
    expect(wire.calls).toEqual([]);
  });

  it('files that change while the commit is made come back with the new list', async () => {
    wire.isChangedAtCommit = true;

    expect(await publish()).toEqual({
      kind: 'changed',
      plan: planOf({ files: 24 }),
      wasCommitted: false,
      remoteUrl: null,
    });
    expect(wire.calls).toEqual([]);
  });

  it('a commit made before the push stops it, takes the link back and keeps the repository', async () => {
    wire.outcome = { kind: 'changed' };

    expect(await publish()).toEqual({
      kind: 'changed',
      plan: wire.plan,
      wasCommitted: true,
      remoteUrl: REPO_URL,
    });
    expect(wire.origin).toBeNull();
    expect(kindInStore()).toBe('folder');
  });

  it('a retry never pushes or commits files that changed after the commit', async () => {
    wire.outcome = REFUSED;
    await publish();
    wire.plan = planOf({ files: 24, start: 'changes' });
    wire.outcome = UP;

    const retried = await publish({
      remote: { kind: 'address', url: REPO_URL },
      plan: wire.plan,
      commit: 'abc1234',
    });

    expect(retried).toMatchObject({ kind: 'changed', plan: wire.plan });
    expect(wire.pushed).toHaveLength(1);
    expect(wire.committedLists).toHaveLength(1);
  });

  it('says where it stopped when the address cannot be linked', async () => {
    wire.linkError = 'not a valid address';

    expect(await publish({ remote: { kind: 'address', url: 'harborline' } })).toMatchObject({
      step: 'link',
      message: 'not a valid address',
    });
    expect(wire.calls).toEqual(['commit Initial commit']);
  });

  it('goes on with the last write alone when main is up and the row was not saved', async () => {
    injectDbFault({ match: /UPDATE projects SET kind/, message: 'disk full' });
    const failed = await publish();
    expect(failed).toMatchObject({ kind: 'failed', step: 'finish', remoteUrl: REPO_URL });
    expect(wire.origin).toBe(REPO_URL);
    expect(kindInStore()).toBe('folder');

    const calls = wire.calls.length;
    const retried = await publish({ remote: { kind: 'address', url: REPO_URL }, from: 'finish' });

    expect(retried).toEqual({ kind: 'published', remoteUrl: REPO_URL });
    expect(wire.calls).toHaveLength(calls);
    expect(kindInStore()).toBe('repo');
  });

  it('keeps the link when main is up and only the default branch failed, then goes on from the push', async () => {
    wire.outcome = { kind: 'failed', step: 'head', message: 'config is locked' };
    expect(await publish()).toMatchObject({ step: 'head', remoteUrl: REPO_URL });
    expect(wire.origin).toBe(REPO_URL);

    wire.outcome = UP;
    const retried = await publish({
      remote: { kind: 'address', url: REPO_URL },
      commit: 'abc1234',
      from: 'push',
    });

    expect(retried.kind).toBe('published');
    expect(wire.pushed).toEqual(['abc1234', 'abc1234']);
    expect(wire.calls.filter((call) => call.startsWith('commit'))).toHaveLength(1);
  });

  it('stops before the push and takes the link back when another session took the folder', async () => {
    await answerFolderLease({ lostAtCheck: 4 });

    expect(await publish()).toMatchObject({
      step: 'push',
      message: 'Another session took harborline. Retry.',
    });
    expect(wire.calls).not.toContain('push');
    expect(wire.origin).toBeNull();
  });

  it('names the session that writes in the folder and touches nothing', async () => {
    await answerFolderLease({ busyWith: 'Tighten the intro' });

    expect(await publish()).toMatchObject({
      kind: 'failed',
      message: 'Tighten the intro is writing in harborline. Publish it once that turn ends.',
    });
    expect(wire.calls).toEqual([]);
  });

  it('drops an old first lap in the same write', async () => {
    const phase = freshBootstrapPhase(TEST_NOW);
    await setSetting(storySqlite(), bootstrapPhaseKey(HARBORLINE), serializeBootstrapPhase(phase));
    useAppStore.setState({ bootstrapPhase: { [HARBORLINE]: phase } });

    await publish();

    expect(useAppStore.getState().bootstrapPhase[HARBORLINE]).toBeUndefined();
    expect(
      await rowsOf({ sql: "SELECT key FROM settings WHERE key LIKE 'bootstrap.phase.%'" }),
    ).toEqual([]);
  });
});
