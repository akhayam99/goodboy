import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import { aProject, aSession, nextProjectId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  importStore,
  resetStorySpies,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import { clearOnlyOnline } from '../../../store/runtime/worktreeStatuses/onlyOnline';
import {
  ensure,
  resetWorktreeStatusCache,
  worktreeStatusKey,
} from '../../../store/runtime/worktreeStatuses/cache';
import { actionIntentOf } from '../../actions/actionIntentOf';
import { pushOverOriginAction, PUSH_OVER_ORIGIN_LABEL } from './pushOverOriginAction';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-ledger-core' });
const PROJECT_ID = nextProjectId();
const WORKSPACE_ID = nextWorkspaceId();
const BRANCH = 'ak/ledger-export';
const WORKTREE = '/work/ledger-core';
const FIRST_SHA = 'c81e5aa0f3d2';
const MOVED_SHA = '9f8e7d6c5b4a';
const ONLY_ONLINE = [{ sha: 'a1b2c3d4e5f6', subject: 'Add the export retry' }];

type Origin = {
  remoteSha: string;
  onlyOnline: ReadonlyArray<{ readonly sha: string; readonly subject: string }>;
};

let useAppStore: StoryStore;
let origin: Origin;
let pushOutcome: unknown;

const originRead = vi.fn(() => ({
  remoteSha: origin.remoteSha,
  knownRemoteSha: origin.remoteSha,
  commits: [],
  onlyOnline: origin.onlyOnline,
  fetchError: null,
}));
const leasePush = vi.fn(() => pushOutcome);

const seedStore = () => {
  useAppStore.setState({
    sessions: [aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID })],
    projects: [aProject({ id: PROJECT_ID, workspaceId: WORKSPACE_ID, name: 'ledger-core' })],
    sessionProjectMounts: {
      [SESSION_ID]: [
        {
          mountId: MOUNT_ID,
          sessionId: SESSION_ID,
          projectId: PROJECT_ID,
          mountName: 'ledger-core',
          worktreePath: WORKTREE,
          lastWorktreePath: null,
          repoRoot: '/repos/ledger-core',
          branch: BRANCH,
          baseBranch: null,
          parallelIndex: 0,
          isAttached: true,
          diskState: 'present',
          revision: 1,
        },
      ],
    },
  });
};

const actionOfStore = () => {
  const state = useAppStore.getState();
  return pushOverOriginAction({
    sessionId: SESSION_ID,
    mountId: MOUNT_ID,
    branch: BRANCH,
    worktreePath: WORKTREE,
    ahead: 10,
    behind: 3,
    pushBranch: state.pushBranch,
    checkBranchOrigin: state.checkBranchOrigin,
  });
};

const readOrigin = async () => {
  await useAppStore.getState().checkBranchOrigin({ sessionId: SESSION_ID, mountId: MOUNT_ID });
};

const commandsOf = (spy: {
  readonly mock: { readonly calls: ReadonlyArray<ReadonlyArray<unknown>> };
}) => spy.mock.calls.length;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(() => {
  resetStorySpies();
  resetWorktreeStatusCache();
  clearOnlyOnline({ mountId: MOUNT_ID });
  originRead.mockClear();
  leasePush.mockClear();
  origin = { remoteSha: FIRST_SHA, onlyOnline: ONLY_ONLINE };
  pushOutcome = { kind: 'pushed' };
  stubStoryInvoke({
    history_origin_ahead: originRead,
    git_push_with_lease: leasePush,
    worktree_status: () => ({ branch: BRANCH }),
    gh_run: { stdout: '', stderr: '', exitCode: 1 },
  });
  seedStore();
});

describe('Push over origin', () => {
  it('says what gets replaced before it acts and asks for a confirm', () => {
    const action = actionOfStore();

    expect(action.label).toBe('Push over origin');
    expect(action.requiresConfirm).toBe(true);
    expect(action.confirm.title).toBe('Replace 3 commits on origin?');
    expect(action.confirm.description).toContain('3 commits on origin are replaced by the 10 here');
    expect(commandsOf(leasePush)).toBe(0);
  });

  it('takes the caution intent like every action that rewrites origin', () => {
    expect(actionIntentOf({ verb: PUSH_OVER_ORIGIN_LABEL })).toBe('caution');
  });

  it('pushes with a lease on the origin sha it read, for the mount it names', async () => {
    await readOrigin();
    const action = actionOfStore();

    await action.run();

    expect(leasePush).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        cwd: WORKTREE,
        branch: BRANCH,
        expectedRemoteSha: FIRST_SHA,
      }),
    );
  });

  it('never pushes without an origin sha: it reads origin and asks again', async () => {
    const action = actionOfStore();

    await expect(action.run()).rejects.toThrow('Origin was not read yet');

    expect(commandsOf(leasePush)).toBe(0);
    expect(commandsOf(originRead)).toBe(1);
  });

  it('shows the origin read error, not the retry message, when the read fails', async () => {
    stubStoryInvoke({
      history_origin_ahead: () => Promise.reject(new Error('fatal: could not read from remote')),
      git_push_with_lease: leasePush,
      worktree_status: () => ({ branch: BRANCH }),
    });
    const action = actionOfStore();

    await expect(action.run()).rejects.toThrow('could not read from remote');
    expect(commandsOf(leasePush)).toBe(0);
  });

  it('asks again and pushes nothing when origin moved while the confirm was open', async () => {
    await readOrigin();
    const action = actionOfStore();
    origin = { remoteSha: MOVED_SHA, onlyOnline: ONLY_ONLINE };
    await readOrigin();

    await expect(action.run()).rejects.toThrow('Origin changed while you were confirming');

    expect(commandsOf(leasePush)).toBe(0);
    expect(commandsOf(originRead)).toBe(3);
  });

  it('asks again when the commits only on origin changed while the confirm was open', async () => {
    await readOrigin();
    const action = actionOfStore();
    origin = {
      remoteSha: FIRST_SHA,
      onlyOnline: [...ONLY_ONLINE, { sha: 'f0e1d2c3b4a5', subject: 'Fix the ledger total' }],
    };
    await readOrigin();

    await expect(action.run()).rejects.toThrow('Origin changed while you were confirming');

    expect(commandsOf(leasePush)).toBe(0);
  });

  it('shows the hook output when the push fails, reads origin again and never forces', async () => {
    await readOrigin();
    pushOutcome = {
      kind: 'failed',
      message: '$ yarn knip\nUnused files (15)\nerror: failed to push some refs',
    };
    const action = actionOfStore();

    await expect(action.run()).rejects.toThrow('Unused files (15)');

    expect(commandsOf(leasePush)).toBe(1);
    expect(commandsOf(originRead)).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(leasePush.mock.calls)).not.toContain('force');
    expect(storySpies.tauriInvoke).not.toHaveBeenCalledWith('git_push', expect.anything());
  });

  it('shows the moved message when the lease is stale and never retries', async () => {
    await readOrigin();
    pushOutcome = { kind: 'stale', message: 'stale info' };
    const action = actionOfStore();

    await expect(action.run()).rejects.toThrow(/origin/i);

    expect(commandsOf(leasePush)).toBe(1);
  });

  it('reads the statuses after the origin read, so the counts are not stale', async () => {
    await readOrigin();
    await ensure({
      key: worktreeStatusKey({ worktreePath: WORKTREE }),
      worktreePath: WORKTREE,
      baseBranch: undefined,
      maxAgeMs: 0,
    });
    const order: string[] = [];
    stubStoryInvoke({
      history_origin_ahead: () => {
        order.push('origin');
        return originRead();
      },
      git_push_with_lease: () => {
        order.push('push');
        return { kind: 'failed', message: 'hook declined' };
      },
      worktree_status: () => {
        order.push('status');
        return { branch: BRANCH };
      },
    });
    const action = actionOfStore();

    await expect(action.run()).rejects.toThrow('hook declined');

    expect(order).toEqual(['origin', 'push', 'origin', 'status']);
  });
});
