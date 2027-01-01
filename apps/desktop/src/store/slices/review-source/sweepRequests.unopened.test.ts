import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aProject, aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';
import { buildSessionProjectMounts } from '../worktrees/buildSessionProjectMounts';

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
  readonly repositoryOn: ReadonlyArray<string>;
};

const mountsNaming = ({ repositoryOn }: NamingParams) => ({
  [SESSION.id]: buildSessionProjectMounts({
    projects: [LEDGER],
    rows: MOUNTS.map((id, index) => ({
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
  it('starts one gh for all branches, none for a mount alone, and says each read failed', async () => {
    const gh = vi.fn(() => OUT);
    stubStoryInvoke({ gh_run: gh });

    await store.getState().sweepRequests();

    expect(gh).toHaveBeenCalledTimes(1);
    expect(entriesNow()).toHaveLength(MOUNTS.length);
    expect(entriesNow().every((entry) => entry.failedAt !== null && !entry.loading)).toBe(true);
  });

  it('reads the mounts again once GitHub answers', async () => {
    stubStoryInvoke({ gh_run: () => OUT });
    await store.getState().sweepRequests();
    const gh = vi.fn(() => NO_REQUESTS);
    stubStoryInvoke({ gh_run: gh, worktree_sync_branch_ref: null });

    await store.getState().sweepRequests({ shouldSkipUnknownRequest: true });

    expect(gh).toHaveBeenCalledTimes(1);
    expect(entriesNow().every((entry) => entry.failedAt === null && entry.fetchedAt !== null)).toBe(
      true,
    );
  });
});
