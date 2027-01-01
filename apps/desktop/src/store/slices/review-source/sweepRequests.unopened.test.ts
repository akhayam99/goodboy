import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aProject, aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';
import { buildSessionProjectMounts } from '../worktrees/buildSessionProjectMounts';
import { GITHUB_UNREACHABLE } from '../github/githubRequestErrorOf';
import { ASK_AGAIN_AFTER_MS } from './prefetchGithubBranches';
import type { SweepRequestsParams } from './types';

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

const WORKSPACE = aWorkspace({ name: 'Harborline' });
const LEDGER = aProject({
  workspaceId: WORKSPACE.id,
  name: 'ledger-core',
  remoteUrl: 'git@github.com:harborline/ledger-core.git',
});
const SESSION = aSession({ workspaceId: WORKSPACE.id });
const MOUNTS = ['mount-one', 'mount-two', 'mount-three'];

type NamingParams = {
  readonly ids?: ReadonlyArray<string>;
  readonly repositoryOn: ReadonlyArray<string>;
};

const mountsNaming = ({ ids = MOUNTS, repositoryOn }: NamingParams) => ({
  [SESSION.id]: buildSessionProjectMounts({
    projects: [LEDGER],
    rows: ids.map((id, index) => ({
      id,
      sessionId: SESSION.id,
      projectId: LEDGER.id,
      worktreePath: `/worktrees/${id}`,
      branch: `ak/${id}`,
      parallelIndex: index,
      ...(repositoryOn.includes(id) && { repoSlug: 'harborline/ledger-core' }),
      createdAt: 1,
    })),
  }),
});

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    projects: [LEDGER],
    sessions: [SESSION],
    sessionMounts: {},
    sessionProjectMounts: mountsNaming({ repositoryOn: MOUNTS }),
    githubStatus: { mode: 'gh-cli', available: true },
    mountGithub: {},
    currentSessionId: null,
  });
});

const OUT = {
  stdout: '',
  stderr: 'error connecting to api.github.com',
  exitCode: 1,
};

const NO_REQUESTS = {
  stdout: JSON.stringify({
    data: { repository: { b0: { nodes: [] }, b1: { nodes: [] }, b2: { nodes: [] } } },
  }),
  stderr: '',
  exitCode: 0,
};

const entriesNow = () => Object.values(store.getState().mountGithub);

describe('the sweep over a session nobody opened in this launch', () => {
  it.each([
    { name: 'every worktree names', repositoryOn: MOUNTS },
    { name: 'one worktree of the project names', repositoryOn: ['mount-two'] },
  ])('asks once for all branches when $name the repository', async ({ repositoryOn }) => {
    store.setState({ sessionProjectMounts: mountsNaming({ repositoryOn }) });
    const gh = vi.fn((_args: unknown) => NO_REQUESTS);
    stubStoryInvoke({ gh_run: gh, worktree_sync_branch_ref: null });

    await store.getState().sweepRequests();

    expect(gh).toHaveBeenCalledTimes(1);
    const asked = JSON.stringify(gh.mock.calls[0]);
    expect(MOUNTS.every((id) => asked.includes(`ak/${id}`))).toBe(true);
  });
});

describe('the sweep while GitHub cannot be reached', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const sweep = async (params: SweepRequestsParams = {}): Promise<void> => {
    const swept = store.getState().sweepRequests(params);
    await vi.advanceTimersByTimeAsync(ASK_AGAIN_AFTER_MS);
    await swept;
  };

  it('asks once more after a moment, never for a mount alone, and says each read failed', async () => {
    const gh = vi.fn(() => OUT);
    stubStoryInvoke({ gh_run: gh });

    await sweep();

    expect(gh).toHaveBeenCalledTimes(2);
    expect(entriesNow()).toHaveLength(MOUNTS.length);
    expect(entriesNow().every((entry) => entry.failedAt !== null && !entry.loading)).toBe(true);
  });

  it('marks the branches of a pressed refresh at once, and says in one sentence what is wrong', async () => {
    stubStoryInvoke({ gh_run: () => OUT });

    const swept = store.getState().sweepRequests({ sessionId: SESSION.id, isForced: true });
    expect(entriesNow().map((entry) => entry.loading)).toEqual([true, true, true]);
    await vi.advanceTimersByTimeAsync(ASK_AGAIN_AFTER_MS);
    await swept;

    expect(entriesNow().map((entry) => ({ loading: entry.loading, error: entry.error }))).toEqual(
      MOUNTS.map(() => ({ loading: false, error: GITHUB_UNREACHABLE })),
    );
  });

  it('fails nothing when only the first question met a short break', async () => {
    const gh = vi.fn(() => NO_REQUESTS).mockImplementationOnce(() => OUT);
    stubStoryInvoke({ gh_run: gh, worktree_sync_branch_ref: null });

    await sweep();

    expect(gh).toHaveBeenCalledTimes(2);
    expect(entriesNow().every((entry) => entry.failedAt === null)).toBe(true);
  });

  it('leaves the last answer alone until the second question failed too', async () => {
    stubStoryInvoke({ gh_run: () => NO_REQUESTS, worktree_sync_branch_ref: null });
    await sweep();
    const known = store.getState().mountGithub;
    stubStoryInvoke({ gh_run: () => OUT });

    const swept = store.getState().sweepRequests();
    await vi.advanceTimersByTimeAsync(ASK_AGAIN_AFTER_MS - 1);
    expect(store.getState().mountGithub).toBe(known);
    await vi.advanceTimersByTimeAsync(1);
    await swept;

    expect(entriesNow().every((entry) => entry.failedAt !== null && entry.fetchedAt !== null)).toBe(
      true,
    );
  });

  it('keeps the twenty branches that answered when the next ones did not', async () => {
    const ids = Array.from({ length: 23 }, (_, index) => `mount-${index}`);
    store.setState({ sessionProjectMounts: mountsNaming({ ids, repositoryOn: ids }) });
    const gh = vi.fn(() => OUT).mockImplementationOnce(() => NO_REQUESTS);
    stubStoryInvoke({ gh_run: gh, worktree_sync_branch_ref: null });

    await sweep();

    expect(gh).toHaveBeenCalledTimes(3);
    expect(entriesNow().filter((entry) => entry.failedAt === null)).toHaveLength(20);
  });

  it('reads the mounts again once GitHub answers', async () => {
    stubStoryInvoke({ gh_run: () => OUT });
    await sweep();
    const gh = vi.fn(() => NO_REQUESTS);
    stubStoryInvoke({ gh_run: gh, worktree_sync_branch_ref: null });

    await sweep({ shouldSkipUnknownRequest: true });

    expect(gh).toHaveBeenCalledTimes(1);
    expect(entriesNow().every((entry) => entry.failedAt === null && entry.fetchedAt !== null)).toBe(
      true,
    );
  });
});
