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

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IsoDateTime, MountId, SessionId, WorktreeStatus } from '@goodboy/types';
import { brandId } from '@goodboy/types';
import type { MountGithubState } from '../../../store/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import type { MountRequestState } from '../../../store/slices/mount-request/state';
import { at, mergedGithub, paymentsApi } from '../../../features/workspace/testing/sessionColumn';
import type { RefreshPrOptions } from '../../../store/slices/github/refreshMountPr';
import { MOUNT_READ_DEADLINE_MS, useMountReads } from '.';

let useAppStore: StoryStore;

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const MOUNT = brandId<MountId>({ value: 'mount-payments-api' });
const PATH = '/w/payments-api';

const MOUNTS = [{ mountId: MOUNT, worktreePath: PATH, isReadable: true }];
const NO_TARGETS: ReadonlyArray<{ readonly worktreePath: string }> = [];
const NO_STATUSES: ReadonlyMap<string, WorktreeStatus> = new Map();
const NO_PENDING: ReadonlySet<string> = new Set();

type GithubParams = {
  readonly fetchedAt: IsoDateTime | null;
  readonly failedAt: IsoDateTime | null;
};

const githubOf = ({ fetchedAt, failedAt }: GithubParams): MountGithubState => ({
  ...mergedGithub(),
  pr: null,
  fetchedAt,
  failedAt,
  mountId: MOUNT,
  projectId: paymentsApi.id,
  revision: 1,
  repository: 'harborline/payments-api',
  host: 'github.com',
  branch: 'ak/fix-redirect',
  prs: [],
  links: [],
});

const READ_AT = at('2026-10-04T09:00:00.000Z');
const RETRIED_AT = at('2026-10-04T09:05:00.000Z');

const SIBLING = brandId<MountId>({ value: 'mount-ledger-core' });

type GitlabParams = {
  readonly fetchedAt: IsoDateTime | null;
  readonly failedAt: IsoDateTime | null;
};

const gitlabOf = ({ fetchedAt, failedAt }: GitlabParams): MountRequestState => ({
  kind: 'gitlab',
  mountId: MOUNT,
  projectId: paymentsApi.id,
  revision: 1,
  host: 'gitlab.com',
  projectPath: 'harborline/payments-api',
  branch: 'ak/fix-redirect',
  mr: null,
  mrs: [],
  links: [],
  approvals: null,
  fetchedAt,
  failedAt,
  loading: false,
  error: null,
});

const reads = () =>
  renderHook(() =>
    useMountReads({
      sessionId: SESSION,
      mounts: MOUNTS,
      targets: NO_TARGETS,
      statuses: NO_STATUSES,
      pending: NO_PENDING,
    }),
  );

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the read state of a mount', () => {
  it('is unread while the pull request read has not landed', () => {
    const { result } = reads();

    expect([...result.current.unreadMountIds]).toEqual([MOUNT]);
    expect(result.current.failedMountIds.size).toBe(0);
  });

  it('is read once the pull request read landed', () => {
    useAppStore.setState({
      mountGithub: { [MOUNT]: githubOf({ fetchedAt: READ_AT, failedAt: null }) },
    });
    const { result } = reads();

    expect(result.current.unreadMountIds.size).toBe(0);
    expect(result.current.failedMountIds.size).toBe(0);
  });

  it('is failed when the pull request read failed, never an endless skeleton', () => {
    useAppStore.setState({
      mountGithub: { [MOUNT]: githubOf({ fetchedAt: null, failedAt: READ_AT }) },
    });
    const { result } = reads();

    expect(result.current.unreadMountIds.size).toBe(0);
    expect([...result.current.failedMountIds]).toEqual([MOUNT]);
  });

  it('is read, with no retry, when GitHub is not connected', () => {
    useAppStore.setState({
      githubStatus: { available: false, mode: 'absent' },
    });
    const { result } = reads();

    expect(result.current.unreadMountIds.size).toBe(0);
    expect(result.current.failedMountIds.size).toBe(0);
  });

  it('turns a stuck read into a failed one after the deadline', () => {
    vi.useFakeTimers();
    const { result } = reads();
    expect(result.current.unreadMountIds.size).toBe(1);

    act(() => {
      vi.advanceTimersByTime(MOUNT_READ_DEADLINE_MS + 1);
    });

    expect(result.current.unreadMountIds.size).toBe(0);
    expect([...result.current.failedMountIds]).toEqual([MOUNT]);
  });

  it('is read again when the answer lands after the deadline', () => {
    vi.useFakeTimers();
    const { result } = reads();
    act(() => {
      vi.advanceTimersByTime(MOUNT_READ_DEADLINE_MS + 1);
    });
    expect([...result.current.failedMountIds]).toEqual([MOUNT]);

    act(() => {
      useAppStore.setState({
        mountGithub: { [MOUNT]: githubOf({ fetchedAt: READ_AT, failedAt: null }) },
      });
    });

    expect(result.current.failedMountIds.size).toBe(0);
    expect(result.current.unreadMountIds.size).toBe(0);
  });

  it('retries the same read, shows it as unread meanwhile, then reports the new result', async () => {
    const refresh = vi.fn(async (_sessionId: SessionId, _opts?: RefreshPrOptions) => {
      useAppStore.setState({
        mountGithub: {
          [MOUNT]: githubOf({ fetchedAt: RETRIED_AT, failedAt: null }),
        },
      });
    });
    useAppStore.setState({
      refreshSessionPr: refresh,
      mountGithub: { [MOUNT]: githubOf({ fetchedAt: null, failedAt: READ_AT }) },
    });
    const { result } = reads();
    expect(result.current.failedMountIds.size).toBe(1);

    act(() => {
      result.current.retry({ mountId: MOUNT });
    });
    expect(result.current.unreadMountIds.size).toBe(1);
    expect([...result.current.retryingMountIds]).toEqual([MOUNT]);
    expect(refresh).toHaveBeenCalledWith(SESSION, { mountId: MOUNT, force: true });

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(result.current.unreadMountIds.size).toBe(0);
    expect(result.current.failedMountIds.size).toBe(0);
    expect(result.current.retryingMountIds.size).toBe(0);
  });

  it('shows the retry again when the retried read fails once more', async () => {
    const refresh = vi.fn(async (_sessionId: SessionId, _opts?: RefreshPrOptions) => undefined);
    useAppStore.setState({
      refreshSessionPr: refresh,
      mountGithub: { [MOUNT]: githubOf({ fetchedAt: null, failedAt: READ_AT }) },
    });
    const { result } = reads();

    act(() => {
      result.current.retry({ mountId: MOUNT });
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect([...result.current.failedMountIds]).toEqual([MOUNT]);
  });

  it('keeps the last known read when a newer read fails', () => {
    useAppStore.setState({
      mountGithub: { [MOUNT]: githubOf({ fetchedAt: READ_AT, failedAt: RETRIED_AT }) },
    });
    const { result } = reads();

    expect(result.current.failedMountIds.size).toBe(0);
    expect(result.current.unreadMountIds.size).toBe(0);
  });

  it('keeps the last known read when a later read of the same mount fails', () => {
    useAppStore.setState({
      mountGithub: { [MOUNT]: githubOf({ fetchedAt: READ_AT, failedAt: null }) },
    });
    const { result } = reads();
    expect(result.current.failedMountIds.size).toBe(0);

    act(() => {
      useAppStore.setState({
        mountGithub: { [MOUNT]: githubOf({ fetchedAt: READ_AT, failedAt: RETRIED_AT }) },
      });
    });

    expect(result.current.failedMountIds.size).toBe(0);
    expect(result.current.unreadMountIds.size).toBe(0);
  });

  it('keeps the last known read of a GitLab mount when a newer read fails', () => {
    useAppStore.setState({
      mountRequests: { [MOUNT]: gitlabOf({ fetchedAt: READ_AT, failedAt: RETRIED_AT }) },
    });
    const { result } = reads();

    expect(result.current.failedMountIds.size).toBe(0);
  });

  it('reads a silent GitLab failure from failedAt', () => {
    useAppStore.setState({
      mountRequests: { [MOUNT]: gitlabOf({ fetchedAt: null, failedAt: READ_AT }) },
    });
    const { result } = reads();

    expect([...result.current.failedMountIds]).toEqual([MOUNT]);
  });

  it('lets GitHub not connected skip the wait for GitHub mounts only', () => {
    useAppStore.setState({
      githubStatus: { available: false, mode: 'absent' },
      mountRequests: { [MOUNT]: gitlabOf({ fetchedAt: null, failedAt: null }) },
    });
    const { result } = reads();

    expect([...result.current.unreadMountIds]).toEqual([MOUNT]);
  });

  it('turns a retry that never settles into a failure at the deadline', () => {
    vi.useFakeTimers();
    const refresh = vi.fn(
      (_sessionId: SessionId, _opts?: RefreshPrOptions) => new Promise<void>(() => undefined),
    );
    useAppStore.setState({ refreshSessionPr: refresh });
    const { result } = reads();

    act(() => {
      result.current.retry({ mountId: MOUNT });
    });
    expect(result.current.unreadMountIds.size).toBe(1);
    act(() => {
      vi.advanceTimersByTime(MOUNT_READ_DEADLINE_MS + 1);
    });

    expect([...result.current.failedMountIds]).toEqual([MOUNT]);
  });

  it('gives each mount its own deadline when a sibling settles', () => {
    vi.useFakeTimers();
    const mounts = [
      { mountId: MOUNT, worktreePath: null, isReadable: true },
      { mountId: SIBLING, worktreePath: null, isReadable: true },
    ];
    const { result } = renderHook(() =>
      useMountReads({
        sessionId: SESSION,
        mounts,
        targets: NO_TARGETS,
        statuses: NO_STATUSES,
        pending: NO_PENDING,
      }),
    );
    act(() => {
      vi.advanceTimersByTime(MOUNT_READ_DEADLINE_MS - 1000);
    });
    act(() => {
      useAppStore.setState({
        mountGithub: {
          [SIBLING]: { ...githubOf({ fetchedAt: READ_AT, failedAt: null }), mountId: SIBLING },
        },
      });
    });
    act(() => {
      vi.advanceTimersByTime(1001);
    });

    expect([...result.current.failedMountIds]).toEqual([MOUNT]);
  });
});
