// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId } from '@goodboy/types';
import type { MountId, ProjectId, SessionId, WorkspaceId } from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());

import { pushActions } from '../../../features/suggestions/useSuggestionActions/pushActions';
import { stopCancellable } from '../../../shared/lib/processCancel/stopCancellable';
import { resetWorktreeStatusCache } from '../../runtime/worktreeStatuses/cache';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const PROJECT_ID = brandId<ProjectId>({ value: 'project-ledger-core' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-ledger-core' });

type Call = { readonly command: string; readonly args: Record<string, unknown> };

const argsOf = ({ value }: { readonly value: unknown }): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? Object.fromEntries(Object.entries(value)) : {};

type Deferred = {
  readonly promise: Promise<unknown>;
  readonly resolve: (value: unknown) => void;
  readonly reject: (reason: unknown) => void;
};

const deferred = (): Deferred => {
  const handlers: { resolve: (value: unknown) => void; reject: (reason: unknown) => void } = {
    resolve: () => undefined,
    reject: () => undefined,
  };
  const promise = new Promise<unknown>((resolve, reject) => {
    handlers.resolve = resolve;
    handlers.reject = reject;
  });
  return { promise, resolve: handlers.resolve, reject: handlers.reject };
};

let store: StoryStore;
let pushCall: Deferred;
const calls: Array<Call> = [];

const seed = (): void => {
  store.setState({
    sessions: [
      aSession({
        id: SESSION_ID,
        workspaceId: WORKSPACE_ID,
        activeMountId: MOUNT_ID,
        activeProjectId: PROJECT_ID,
      }),
    ],
    projects: [aProject({ id: PROJECT_ID, workspaceId: WORKSPACE_ID, name: 'ledger-core' })],
    sessionActiveMount: { [SESSION_ID]: MOUNT_ID },
    sessionActiveProject: { [SESSION_ID]: PROJECT_ID },
    sessionMounts: {},
    refreshSessionPr: vi.fn(async () => undefined),
    reportError: vi.fn(async () => undefined),
    recordLocalCheck: vi.fn(),
    sessionProjectMounts: {
      [SESSION_ID]: [
        {
          mountId: MOUNT_ID,
          sessionId: SESSION_ID,
          projectId: PROJECT_ID,
          mountName: 'ledger-core',
          worktreePath: '/worktrees/ledger-core',
          lastWorktreePath: '/worktrees/ledger-core',
          repoRoot: '/repos/ledger-core',
          branch: 'hl/feat-rates',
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

const actions = () =>
  pushActions({
    sessionId: SESSION_ID,
    mountId: MOUNT_ID,
    pushBranch: store.getState().pushBranch,
  });

const callsOf = ({ command }: { readonly command: string }): ReadonlyArray<Call> =>
  calls.filter((call) => call.command === command);

const untilPushStarted = async (): Promise<void> => {
  await vi.waitFor(() => expect(callsOf({ command: 'git_push' })).toHaveLength(1));
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  resetWorktreeStatusCache();
  calls.length = 0;
  pushCall = deferred();
  seed();
  stubStoryInvoke({
    git_push: (args: unknown) => {
      calls.push({ command: 'git_push', args: argsOf({ value: args }) });
      return pushCall.promise;
    },
    proc_cancel: (args: unknown) => {
      calls.push({ command: 'proc_cancel', args: argsOf({ value: args }) });
      return true;
    },
    worktree_sync_branch_ref: (args: unknown) => {
      calls.push({ command: 'worktree_sync_branch_ref', args: argsOf({ value: args }) });
      return { kind: 'unchanged' };
    },
  });
});

describe('Stop on the Push card', () => {
  it('cancels the running git push by the id the push was started with and reads the real state', async () => {
    const run = actions().primary?.run();
    await untilPushStarted();
    const [started] = callsOf({ command: 'git_push' });

    await actions().stop?.run();
    pushCall.reject({ kind: 'cancelled', message: 'Stopped before it finished.' });
    await run;

    const [cancelled] = callsOf({ command: 'proc_cancel' });
    expect(typeof started?.args.cancelId).toBe('string');
    expect(cancelled?.args).toEqual({ id: started?.args.cancelId });
    expect(store.getState().refreshSessionPr).toHaveBeenCalledExactlyOnceWith(SESSION_ID, {
      mountId: MOUNT_ID,
      force: true,
      silent: true,
    });
    expect(store.getState().recordLocalCheck).not.toHaveBeenCalled();
  });

  it('fetches the branch ref after a stop, so a push the server already took reads as pushed', async () => {
    const run = actions().primary?.run();
    await untilPushStarted();

    await actions().stop?.run();
    pushCall.reject({ kind: 'cancelled', message: 'Stopped before it finished.' });
    await run;

    const [synced] = callsOf({ command: 'worktree_sync_branch_ref' });
    expect(callsOf({ command: 'worktree_sync_branch_ref' })).toHaveLength(1);
    expect(synced?.args).toMatchObject({
      worktreePath: '/worktrees/ledger-core',
      branch: 'hl/feat-rates',
      workspaceId: WORKSPACE_ID,
      projectId: PROJECT_ID,
    });
  });

  it('reports a warning and still reads the real state when that fetch fails', async () => {
    stubStoryInvoke({
      git_push: (args: unknown) => {
        calls.push({ command: 'git_push', args: argsOf({ value: args }) });
        return pushCall.promise;
      },
      proc_cancel: () => true,
      worktree_sync_branch_ref: () => Promise.reject({ kind: 'io', message: 'offline' }),
    });
    const run = actions().primary?.run();
    await untilPushStarted();

    await actions().stop?.run();
    pushCall.reject({ kind: 'cancelled', message: 'Stopped before it finished.' });

    await expect(run).resolves.toBeUndefined();
    expect(store.getState().reportError).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        title: "Couldn't check whether the push reached the server.",
        severity: 'warning',
        sessionId: SESSION_ID,
      }),
    );
    expect(store.getState().refreshSessionPr).toHaveBeenCalledTimes(1);
  });

  it('raises no warning when the branch never reached the remote, so the stop ended a push that started nothing', async () => {
    const run = actions().primary?.run();
    await untilPushStarted();

    await actions().stop?.run();
    pushCall.reject({ kind: 'cancelled', message: 'Stopped before it finished.' });

    await expect(run).resolves.toBeUndefined();
    expect(callsOf({ command: 'worktree_sync_branch_ref' })).toHaveLength(1);
    expect(store.getState().reportError).not.toHaveBeenCalled();
    expect(store.getState().refreshSessionPr).toHaveBeenCalledTimes(1);
  });

  it('shows why the stop failed when Rust cannot take it, and the push keeps its own result', async () => {
    stubStoryInvoke({
      git_push: (args: unknown) => {
        calls.push({ command: 'git_push', args: argsOf({ value: args }) });
        return pushCall.promise;
      },
      proc_cancel: () => Promise.reject({ kind: 'io', message: 'the command is unavailable' }),
    });
    const run = actions().primary?.run();
    await untilPushStarted();

    await expect(actions().stop?.run()).rejects.toBeDefined();
    pushCall.resolve({ stdout: '', stderr: '', exitCode: 0 });
    await run;

    expect(store.getState().recordLocalCheck).toHaveBeenCalledWith(
      expect.objectContaining({ answer: { error: null } }),
    );
  });

  it('is not a failure: the card keeps no error after a stopped push', async () => {
    const run = actions().primary?.run();
    await untilPushStarted();

    await actions().stop?.run();
    pushCall.reject({ kind: 'cancelled', message: 'Stopped before it finished.' });

    await expect(run).resolves.toBeUndefined();
  });

  it('is a no-op once the push ended: nothing reaches the process and the push stands', async () => {
    const run = actions().primary?.run();
    await untilPushStarted();
    pushCall.resolve({ stdout: '', stderr: '', exitCode: 0 });
    await run;

    await actions().stop?.run();

    expect(callsOf({ command: 'proc_cancel' })).toHaveLength(0);
    expect(store.getState().recordLocalCheck).toHaveBeenCalledWith(
      expect.objectContaining({ answer: { error: null } }),
    );
  });

  it('is a no-op for a mount that is not pushing', async () => {
    expect(await stopCancellable({ key: `push:${MOUNT_ID}` })).toBe(false);

    await actions().stop?.run();

    expect(callsOf({ command: 'proc_cancel' })).toHaveLength(0);
  });

  it('still shows a real failure as an error', async () => {
    const run = actions().primary?.run();
    await untilPushStarted();
    pushCall.resolve({ stdout: '', stderr: 'rejected: non-fast-forward', exitCode: 1 });

    await expect(run).rejects.toThrow('rejected: non-fast-forward');
  });

  it('never chains into anything else: a stop starts no second process', async () => {
    const run = actions().primary?.run();
    await untilPushStarted();

    await actions().stop?.run();
    pushCall.reject({ kind: 'cancelled', message: 'Stopped before it finished.' });
    await run;

    expect(calls.map((call) => call.command).sort()).toEqual([
      'git_push',
      'proc_cancel',
      'worktree_sync_branch_ref',
    ]);
  });
});
