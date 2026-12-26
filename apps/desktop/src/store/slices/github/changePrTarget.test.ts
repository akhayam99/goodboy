// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type MountId, type PullRequestState } from '@goodboy/types';
import { aProject, aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';

const WORKSPACE = aWorkspace({ name: 'Harborline' });
const PROJECT = aProject({ workspaceId: WORKSPACE.id, name: 'payments-api', baseBranch: 'main' });
const SESSION = aSession({ workspaceId: WORKSPACE.id, goal: 'Stop the duplicate credit' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-payments' });

const REQUEST: PullRequestState = {
  number: 318,
  title: 'Stop retried webhooks',
  url: 'https://github.com/harborline/payments-api/pull/318',
  state: 'open',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: 'hl/fix-duplicate-credit',
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: '2026-10-17T09:00:00Z',
};

type GhArgs = { readonly args: ReadonlyArray<string> };

const host = { base: 'main', state: 'OPEN', isRefusing: false };

const ok = (value: unknown) => ({ stdout: JSON.stringify(value), stderr: '', exitCode: 0 });

const answer = ({ args }: GhArgs) => {
  if (args.includes('PATCH')) {
    if (host.isRefusing) {
      return { stdout: '', stderr: 'HTTP 422: Validation Failed', exitCode: 1 };
    }
    host.base = (args.at(-1) ?? '').replace('base=', '');
    return ok({ base: { ref: host.base } });
  }
  if (args[0] === 'pr' && args[1] === 'view') {
    return ok({
      number: 318,
      title: 'Stop retried webhooks',
      body: '',
      url: 'https://github.com/harborline/payments-api/pull/318',
      state: host.state,
      isDraft: false,
      baseRefName: host.base,
      headRefName: 'hl/fix-duplicate-credit',
      headRefOid: 'a41c9e2b7d3',
      updatedAt: '2026-10-17T09:00:00Z',
      mergeable: 'MERGEABLE',
      reviewDecision: '',
      statusCheckRollup: [],
      commits: [],
      files: [],
    });
  }
  return ok({});
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  host.base = 'main';
  host.state = 'OPEN';
  host.isRefusing = false;
  stubStoryInvoke({ gh_run: answer });
  store.setState({
    workspaces: [WORKSPACE],
    projects: [PROJECT],
    sessions: [SESSION],
    sessionProjectMounts: {
      [SESSION.id]: [
        {
          mountId: MOUNT_ID,
          sessionId: SESSION.id,
          projectId: PROJECT.id,
          mountName: 'payments-api',
          worktreePath: '/worktrees/payments-api',
          lastWorktreePath: null,
          repoRoot: '/repos/payments-api',
          branch: 'hl/fix-duplicate-credit',
          baseBranch: null,
          parallelIndex: 0,
          isAttached: true,
          diskState: 'present',
          revision: 1,
        },
      ],
    },
    mountGithub: {
      [MOUNT_ID]: {
        mountId: MOUNT_ID,
        projectId: PROJECT.id,
        revision: 1,
        repository: null,
        host: null,
        branch: 'hl/fix-duplicate-credit',
        prs: [],
        links: [],
        pr: REQUEST,
        linkedIssues: [],
        fetchedAt: null,
        failedAt: null,
        loading: false,
        error: null,
        detail: null,
        detailFetchedAt: null,
        detailLoading: false,
        detailError: null,
      },
    },
    refreshSessionPr: vi.fn(async () => undefined),
    refreshSessionPrDetail: vi.fn(async () => undefined),
    loadPullRequestView: vi.fn(async () => undefined),
    emitNotification: vi.fn(async () => undefined),
  });
});

const patches = (): ReadonlyArray<string> =>
  storySpies.tauriInvoke.mock.calls.flatMap(([command, args]) => {
    const list = command === 'gh_run' ? JSON.stringify(args) : '';
    const found = /base=([^"]+)/.exec(list);
    return found?.[1] === undefined ? [] : [found[1]];
  });

const change = (target: string) =>
  store
    .getState()
    .changePrTarget({ sessionId: SESSION.id, mountId: MOUNT_ID, prNumber: 318, target });

const undo = () => store.getState().undoLastOperation();

describe('changePrTarget', () => {
  it('changes the target, reads the mount again and takes it back on Undo', async () => {
    await change('release/2.4');

    expect(host.base).toBe('release/2.4');
    expect(store.getState().refreshSessionPr).toHaveBeenCalledWith(SESSION.id, {
      force: true,
      mountId: MOUNT_ID,
    });

    await undo();
    expect(host.base).toBe('main');
  });

  it('leaves the target alone on Undo when somebody moved it since', async () => {
    await change('release/2.4');
    host.base = 'release/3.0';

    await undo();

    expect(host.base).toBe('release/3.0');
    expect(patches()).toEqual(['release/2.4']);
  });

  it('leaves a merged request alone on Undo', async () => {
    await change('release/2.4');
    host.state = 'MERGED';

    await undo();

    expect(patches()).toEqual(['release/2.4']);
  });

  it('writes nothing and offers no Undo when the target is that branch already', async () => {
    await change('main');

    expect(patches()).toEqual([]);
    expect(store.getState().undoStack).toEqual([]);
  });

  it('offers no Undo and keeps the reason when the host refuses', async () => {
    host.isRefusing = true;

    await expect(change('release/2.4')).rejects.toThrow('422');

    expect(host.base).toBe('main');
    expect(store.getState().undoStack).toEqual([]);
    expect(store.getState().emitNotification).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't change the target" }),
    );
  });
});
