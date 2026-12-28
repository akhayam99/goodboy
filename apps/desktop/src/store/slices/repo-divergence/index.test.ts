// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BaseDivergence, MountId, Project, WorkspaceId } from '@goodboy/types';
import { brandId } from '@goodboy/types';
import { aProject, aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';

let useAppStore: StoryStore;

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const PAYMENTS = aProject({
  workspaceId: WORKSPACE,
  name: 'payments-api',
  kind: 'repo',
  rootPath: '/work/payments-api',
  baseBranch: 'main',
});
const LEDGER = aProject({
  workspaceId: WORKSPACE,
  name: 'ledger-core',
  kind: 'repo',
  rootPath: '/work/ledger-core',
  baseBranch: 'main',
});

type ReportParams = {
  readonly state: BaseDivergence['state'];
  readonly ahead?: number;
  readonly behind?: number;
  readonly uncommitted?: number;
  readonly message?: string;
};

const reportOf = ({
  state,
  ahead = 0,
  behind = 0,
  uncommitted = 0,
  message,
}: ReportParams): BaseDivergence => ({
  state,
  base: 'main',
  upstream: 'origin/main',
  ahead,
  behind,
  checkoutBranch: 'main',
  uncommitted,
  message: message ?? null,
});

type DivergenceArgs = {
  readonly projectPath: string;
  readonly maxAgeMs: number;
};

type Deferred = {
  readonly promise: Promise<BaseDivergence>;
  readonly resolve: (report: BaseDivergence) => void;
};

const deferred = (): Deferred => {
  let resolve: (report: BaseDivergence) => void = () => undefined;
  const promise = new Promise<BaseDivergence>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

const READY_STATUS = {
  state: 'ready',
  branch: 'main',
  headSubject: 'Bump the lockfile',
  upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  upstream: 'origin/main',
  inProgress: null,
};

const GIT_STUBS = { project_git_status: READY_STATUS, repo_identity: null };

const seed = (projects: ReadonlyArray<Project>): void => {
  useAppStore.setState({ projects, currentWorkspaceId: WORKSPACE });
};

const isDivergenceArgs = (args: unknown): args is DivergenceArgs =>
  typeof args === 'object' && args !== null && 'maxAgeMs' in args && 'projectPath' in args;

const isPathArgs = (args: unknown): args is { readonly projectPath: string } =>
  typeof args === 'object' && args !== null && 'projectPath' in args;

const divergenceCalls = (): ReadonlyArray<DivergenceArgs> =>
  storySpies.tauriInvoke.mock.calls
    .filter(([command]) => command === 'repo_base_divergence')
    .flatMap(([, args]) => (isDivergenceArgs(args) ? [args] : []));

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

describe('checking the base branch of each workspace repo', () => {
  it('stores behind, diverged and up to date per repo, naming each repo and the freshness', async () => {
    seed([PAYMENTS, LEDGER]);
    stubStoryInvoke({
      ...GIT_STUBS,
      repo_base_divergence: ({ projectPath }: DivergenceArgs) =>
        projectPath === PAYMENTS.rootPath
          ? reportOf({ state: 'behind', behind: 3 })
          : reportOf({ state: 'diverged', ahead: 1, behind: 2 }),
    });

    const outcome = await useAppStore
      .getState()
      .checkRepoDivergence({ workspaceId: WORKSPACE, maxAgeMs: 270_000 });

    expect(outcome).toBe('checked');
    expect(useAppStore.getState().repoDivergence[PAYMENTS.id]?.behind).toBe(3);
    expect(useAppStore.getState().repoDivergence[LEDGER.id]?.state).toBe('diverged');
    expect(divergenceCalls()).toEqual([
      expect.objectContaining({ projectPath: PAYMENTS.rootPath, maxAgeMs: 270_000 }),
      expect.objectContaining({ projectPath: LEDGER.rootPath, maxAgeMs: 270_000 }),
    ]);
    expect(useAppStore.getState().repoCheckedAt[WORKSPACE]).toBeGreaterThan(0);
    expect(useAppStore.getState().repoCheckInFlight[WORKSPACE]).toBe(false);
  });

  it('never starts a second check while one is in flight', async () => {
    seed([PAYMENTS]);
    const pending = deferred();
    stubStoryInvoke({
      ...GIT_STUBS,
      repo_base_divergence: () => pending.promise,
    });

    const first = useAppStore
      .getState()
      .checkRepoDivergence({ workspaceId: WORKSPACE, maxAgeMs: 0 });
    const second = await useAppStore
      .getState()
      .checkRepoDivergence({ workspaceId: WORKSPACE, maxAgeMs: 0 });

    expect(second).toBe('skipped');
    expect(divergenceCalls()).toHaveLength(1);
    pending.resolve(reportOf({ state: 'up-to-date' }));
    expect(await first).toBe('checked');
    expect(useAppStore.getState().repoDivergence[PAYMENTS.id]?.state).toBe('up-to-date');
  });

  it('shows a failed fetch on the repo, and Retry asks git again with no cache', async () => {
    seed([PAYMENTS]);
    stubStoryInvoke({
      ...GIT_STUBS,
      repo_base_divergence: async () => {
        throw new Error('Could not resolve host: github.com');
      },
    });

    await useAppStore.getState().checkRepoDivergence({ workspaceId: WORKSPACE, maxAgeMs: 270_000 });

    const failed = useAppStore.getState().repoDivergence[PAYMENTS.id];
    expect(failed?.state).toBe('fetch-failed');
    expect(failed?.message).toContain('Could not resolve host');

    stubStoryInvoke({
      ...GIT_STUBS,
      repo_base_divergence: reportOf({ state: 'behind', behind: 2 }),
    });
    await useAppStore.getState().checkRepoDivergence({ workspaceId: WORKSPACE, maxAgeMs: 0 });

    expect(divergenceCalls().at(-1)?.maxAgeMs).toBe(0);
    expect(useAppStore.getState().repoDivergence[PAYMENTS.id]?.state).toBe('behind');
  });

  it('drops a late answer of an older check once a newer one landed', async () => {
    seed([PAYMENTS]);
    const old = deferred();
    let calls = 0;
    stubStoryInvoke({
      ...GIT_STUBS,
      checkout_update_base: { base: 'main', checkoutBranch: 'main', commitsPulled: 3 },
      repo_base_divergence: () => {
        calls += 1;
        return calls === 1 ? old.promise : Promise.resolve(reportOf({ state: 'up-to-date' }));
      },
    });

    const background = useAppStore
      .getState()
      .checkRepoDivergence({ workspaceId: WORKSPACE, maxAgeMs: 270_000 });
    await useAppStore
      .getState()
      .pullRepoBases({ workspaceId: WORKSPACE, projectIds: [PAYMENTS.id] });
    old.resolve(reportOf({ state: 'behind', behind: 3 }));
    await background;

    expect(useAppStore.getState().repoDivergence[PAYMENTS.id]?.state).toBe('up-to-date');
  });

  it('skips a workspace with no repo projects', async () => {
    seed([aProject({ workspaceId: WORKSPACE, name: 'notes', kind: 'folder' })]);

    const outcome = await useAppStore
      .getState()
      .checkRepoDivergence({ workspaceId: WORKSPACE, maxAgeMs: 0 });

    expect(outcome).toBe('skipped');
    expect(divergenceCalls()).toHaveLength(0);
  });
});

describe('pulling the base branch from the repositories entry', () => {
  it('fast-forwards the repo it names and reads the state again', async () => {
    seed([PAYMENTS, LEDGER]);
    useAppStore.setState({
      repoDivergence: { [PAYMENTS.id]: reportOf({ state: 'behind', behind: 3 }) },
    });
    stubStoryInvoke({
      ...GIT_STUBS,
      checkout_update_base: { base: 'main', checkoutBranch: 'main', commitsPulled: 3 },
      repo_base_divergence: reportOf({ state: 'up-to-date' }),
    });

    const outcomes = await useAppStore
      .getState()
      .pullRepoBases({ workspaceId: WORKSPACE, projectIds: [PAYMENTS.id] });

    expect(outcomes).toEqual([expect.objectContaining({ kind: 'updated', commits: 3 })]);
    const updates = storySpies.tauriInvoke.mock.calls.filter(
      ([command]) => command === 'checkout_update_base',
    );
    expect(updates).toEqual([
      [
        'checkout_update_base',
        expect.objectContaining({ checkoutPath: PAYMENTS.rootPath, baseBranch: 'main' }),
      ],
    ]);
    await vi.waitFor(() => expect(useAppStore.getState().repoPull[PAYMENTS.id]).toBeUndefined());
    expect(useAppStore.getState().repoDivergence[PAYMENTS.id]?.state).toBe('up-to-date');
    expect(divergenceCalls().at(-1)?.maxAgeMs).toBe(0);
  });

  it('answers at once, and says Pulling until the new count is read', async () => {
    seed([PAYMENTS]);
    const pending = deferred();
    stubStoryInvoke({
      ...GIT_STUBS,
      checkout_update_base: { base: 'main', checkoutBranch: 'main', commitsPulled: 3 },
      repo_base_divergence: () => pending.promise,
    });

    const outcomes = await useAppStore
      .getState()
      .pullRepoBases({ workspaceId: WORKSPACE, projectIds: [PAYMENTS.id] });

    expect(outcomes).toEqual([expect.objectContaining({ kind: 'updated', commits: 3 })]);
    expect(divergenceCalls()).toHaveLength(1);
    expect(useAppStore.getState().repoPull[PAYMENTS.id]?.kind).toBe('pulling');
    pending.resolve(reportOf({ state: 'up-to-date' }));
    await vi.waitFor(() => expect(useAppStore.getState().repoPull[PAYMENTS.id]).toBeUndefined());
  });

  it('reads the git status of every pulled repo after the fast-forward', async () => {
    seed([PAYMENTS, LEDGER]);
    stubStoryInvoke({
      ...GIT_STUBS,
      checkout_update_base: { base: 'main', checkoutBranch: 'main', commitsPulled: 2 },
      repo_base_divergence: reportOf({ state: 'up-to-date' }),
    });

    await useAppStore
      .getState()
      .pullRepoBases({ workspaceId: WORKSPACE, projectIds: [PAYMENTS.id, LEDGER.id] });

    await vi.waitFor(() => expect(useAppStore.getState().repoPull).toEqual({}));
    const statePaths = storySpies.tauriInvoke.mock.calls
      .filter(([command]) => command === 'project_git_status')
      .flatMap(([, args]) => (isPathArgs(args) ? [args.projectPath] : []));
    expect(statePaths).toEqual(expect.arrayContaining([PAYMENTS.rootPath, LEDGER.rootPath]));
    const { projectGitStatus, repoDivergence } = useAppStore.getState();
    expect(projectGitStatus[PAYMENTS.id]).toBeDefined();
    expect(projectGitStatus[LEDGER.id]).toBeDefined();
    expect(repoDivergence[PAYMENTS.id]?.state).toBe('up-to-date');
    expect(repoDivergence[LEDGER.id]?.state).toBe('up-to-date');
  });

  it('keeps the reason on the repo when git refuses a dirty checkout', async () => {
    seed([PAYMENTS]);
    const dirty = reportOf({ state: 'behind', behind: 3, uncommitted: 2 });
    stubStoryInvoke({
      ...GIT_STUBS,
      checkout_update_base: async () => {
        throw new Error('this checkout has uncommitted changes. commit or stash them first');
      },
      repo_base_divergence: dirty,
    });

    const outcomes = await useAppStore
      .getState()
      .pullRepoBases({ workspaceId: WORKSPACE, projectIds: [PAYMENTS.id] });

    expect(outcomes).toEqual([expect.objectContaining({ kind: 'skipped' })]);
    const pull = useAppStore.getState().repoPull[PAYMENTS.id];
    expect(pull?.kind === 'refused' ? pull.reason : null).toContain('uncommitted changes');
    await vi.waitFor(() =>
      expect(useAppStore.getState().repoDivergence[PAYMENTS.id]).toEqual(dirty),
    );
  });
});

describe('each pull on its own', () => {
  it('settles a fast repo while a slow one still pulls', async () => {
    seed([PAYMENTS, LEDGER]);
    useAppStore.setState({
      repoDivergence: {
        [PAYMENTS.id]: reportOf({ state: 'behind', behind: 3 }),
        [LEDGER.id]: reportOf({ state: 'behind', behind: 1 }),
      },
    });
    let finishSlow: () => void = () => undefined;
    stubStoryInvoke({
      ...GIT_STUBS,
      checkout_update_base: ({ checkoutPath }: { readonly checkoutPath: string }) => {
        const result = { base: 'main', checkoutBranch: 'main', commitsPulled: 1 };
        return checkoutPath === PAYMENTS.rootPath
          ? result
          : new Promise((done) => {
              finishSlow = () => done(result);
            });
      },
      repo_base_divergence: reportOf({ state: 'up-to-date' }),
    });

    const pulling = useAppStore
      .getState()
      .pullRepoBases({ workspaceId: WORKSPACE, projectIds: [PAYMENTS.id, LEDGER.id] });

    await vi.waitFor(() => expect(useAppStore.getState().repoPull[PAYMENTS.id]).toBeUndefined());
    expect(useAppStore.getState().repoDivergence[PAYMENTS.id]?.state).toBe('up-to-date');
    expect(useAppStore.getState().repoPull[LEDGER.id]).toEqual({ kind: 'pulling', behind: 1 });
    finishSlow();
    expect(await pulling).toHaveLength(2);
  });

  it('drops an offline refusal once a later check reaches origin, and keeps one about files', async () => {
    seed([PAYMENTS, LEDGER]);
    useAppStore.setState({
      repoPull: {
        [PAYMENTS.id]: {
          kind: 'refused',
          behind: 3,
          reason: 'offline',
          gitWords: null,
          isPassing: true,
        },
        [LEDGER.id]: {
          kind: 'refused',
          behind: 1,
          reason: 'files',
          gitWords: null,
          isPassing: false,
        },
      },
    });
    const check = () =>
      useAppStore.getState().checkRepoDivergence({ workspaceId: WORKSPACE, maxAgeMs: 0 });
    stubStoryInvoke({
      ...GIT_STUBS,
      repo_base_divergence: reportOf({ state: 'fetch-failed', message: 'offline' }),
    });
    await check();
    expect(Object.keys(useAppStore.getState().repoPull)).toHaveLength(2);

    stubStoryInvoke({
      ...GIT_STUBS,
      repo_base_divergence: reportOf({ state: 'behind', behind: 3 }),
    });
    await check();
    expect(Object.keys(useAppStore.getState().repoPull)).toEqual([LEDGER.id]);
  });

  it.each([
    { known: 'on main', report: reportOf({ state: 'behind', behind: 3 }) },
    {
      known: 'on a branch nobody could read',
      report: { ...reportOf({ state: 'fetch-failed' }), checkoutBranch: null },
    },
  ])('leaves a checkout $known alone while an agent works in it', async ({ report }) => {
    seed([PAYMENTS, LEDGER]);
    const session = aSession({ workspaceId: WORKSPACE });
    const agent = anAgent({ sessionId: session.id, name: 'Fixer', status: 'running' });
    useAppStore.setState({
      repoDivergence: { [PAYMENTS.id]: report },
      sessionProjectMounts: {
        [session.id]: [
          {
            mountId: brandId<MountId>({ value: 'mount-payments' }),
            sessionId: session.id,
            projectId: PAYMENTS.id,
            mountName: 'payments-api',
            worktreePath: PAYMENTS.rootPath,
            lastWorktreePath: null,
            repoRoot: PAYMENTS.rootPath,
            branch: 'main',
            baseBranch: 'main',
            parallelIndex: 0,
            isAttached: true,
            diskState: 'present',
            revision: 1,
          },
        ],
      },
      sessionPhaseRuns: { [session.id]: [agent] },
    });
    stubStoryInvoke({
      ...GIT_STUBS,
      checkout_update_base: { base: 'main', checkoutBranch: 'main', commitsPulled: 1 },
      repo_base_divergence: reportOf({ state: 'behind', behind: 3 }),
    });

    const outcomes = await useAppStore
      .getState()
      .pullRepoBases({ workspaceId: WORKSPACE, projectIds: [PAYMENTS.id, LEDGER.id] });

    expect(outcomes).toEqual([
      expect.objectContaining({
        kind: 'skipped',
        reason: 'Fixer works in this folder. Stop it or wait.',
      }),
      expect.objectContaining({ kind: 'updated', name: 'ledger-core' }),
    ]);
  });
});

describe('a pull of another window', () => {
  it('says Pulling here too, then reads the settled report without a new fetch', async () => {
    seed([PAYMENTS]);
    stubStoryInvoke({ ...GIT_STUBS, repo_base_divergence: reportOf({ state: 'up-to-date' }) });
    const { followRepoPull } = useAppStore.getState();

    await followRepoPull({ projectId: PAYMENTS.id, pull: { kind: 'pulling', behind: 3 } });
    expect(useAppStore.getState().repoPull[PAYMENTS.id]?.kind).toBe('pulling');
    expect(divergenceCalls()).toHaveLength(0);

    await followRepoPull({ projectId: PAYMENTS.id, pull: null });
    expect(useAppStore.getState().repoPull[PAYMENTS.id]).toBeUndefined();
    expect(useAppStore.getState().repoDivergence[PAYMENTS.id]?.state).toBe('up-to-date');
    expect(divergenceCalls().at(-1)?.maxAgeMs).toBeGreaterThan(0);
  });

  it('keeps Pulling when a new pull starts before the end of the last one is read', async () => {
    seed([PAYMENTS]);
    const slow = deferred();
    stubStoryInvoke({ ...GIT_STUBS, repo_base_divergence: () => slow.promise });
    const { followRepoPull } = useAppStore.getState();
    await followRepoPull({ projectId: PAYMENTS.id, pull: { kind: 'pulling', behind: 3 } });

    const ending = followRepoPull({ projectId: PAYMENTS.id, pull: null });
    await followRepoPull({ projectId: PAYMENTS.id, pull: { kind: 'pulling', behind: 1 } });
    slow.resolve(reportOf({ state: 'behind', behind: 1 }));
    await ending;

    expect(useAppStore.getState().repoPull[PAYMENTS.id]).toEqual({ kind: 'pulling', behind: 1 });
  });

  it('keeps a refusal that lands while an older end is still being read', async () => {
    seed([PAYMENTS]);
    const older = deferred();
    const newer = deferred();
    const reads = [older, newer];
    stubStoryInvoke({
      ...GIT_STUBS,
      repo_base_divergence: () => (reads.shift() ?? newer).promise,
    });
    const { followRepoPull } = useAppStore.getState();
    const refusal = {
      kind: 'refused',
      behind: 3,
      reason: 'offline',
      gitWords: null,
      isPassing: true,
    } as const;
    await followRepoPull({ projectId: PAYMENTS.id, pull: { kind: 'pulling', behind: 3 } });

    const ending = followRepoPull({ projectId: PAYMENTS.id, pull: null });
    const refusing = followRepoPull({ projectId: PAYMENTS.id, pull: refusal });
    older.resolve(reportOf({ state: 'behind', behind: 3 }));
    await ending;
    newer.resolve(reportOf({ state: 'behind', behind: 3 }));
    await refusing;

    expect(useAppStore.getState().repoPull[PAYMENTS.id]).toEqual(refusal);
  });

  it('lets go of the mark when the other window never answers', async () => {
    vi.useFakeTimers();
    try {
      seed([PAYMENTS]);
      stubStoryInvoke({
        ...GIT_STUBS,
        repo_base_divergence: reportOf({ state: 'behind', behind: 3 }),
      });
      await useAppStore
        .getState()
        .followRepoPull({ projectId: PAYMENTS.id, pull: { kind: 'pulling', behind: 3 } });
      await vi.advanceTimersByTimeAsync(5 * 60_000 + 10);
      expect(useAppStore.getState().repoPull[PAYMENTS.id]).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it('ignores a project this window does not hold', async () => {
    seed([PAYMENTS]);
    await useAppStore
      .getState()
      .followRepoPull({ projectId: LEDGER.id, pull: { kind: 'pulling', behind: 1 } });
    expect(useAppStore.getState().repoPull).toEqual({});
  });
});
