import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { MountId, PullRequestHost, SessionId, WorktreeStatus } from '@goodboy/types';
import { useAppStore } from '../../../store';
import {
  isWorktreeStatusSettled,
  refreshWorktreeStatuses,
  worktreeStatusKey,
} from '../../../store/runtime/worktreeStatuses/cache';
import { refreshMountRequests } from '../../../store/slices/review-source/refreshMountRequests';
import { requestHostOf } from '../../../store/slices/review-source/requestHostOf';
import type { AppState, MountGithubState } from '../../../store/types';
import type { MountRequestState } from '../../../store/slices/mount-request/state';
import type { FactRead } from '../../lib/factRead';
import { mountReadOf, type RetryMountReadParams } from '../../lib/mountReadOf';

export const MOUNT_READ_DEADLINE_MS = 6_000;

type MountRef = {
  readonly mountId: MountId;
  readonly worktreePath: string | null;
  readonly isReadable: boolean;
};

type Target = {
  readonly worktreePath: string;
  readonly baseBranch?: string;
};

type Params = {
  readonly sessionId: SessionId;
  readonly mounts: ReadonlyArray<MountRef>;
  readonly targets: ReadonlyArray<Target>;
  readonly statuses: ReadonlyMap<string, WorktreeStatus>;
  readonly pending: ReadonlySet<string>;
};

type MountReads = {
  readonly unreadMountIds: ReadonlySet<string>;
  readonly failedMountIds: ReadonlySet<MountId>;
  readonly retry: (params: RetryMountReadParams) => void;
};

type FetchFacts = {
  readonly isFetched: boolean;
  readonly isLoading: boolean;
  readonly hasFailed: boolean;
};

type FetchParams = {
  readonly fetch: FetchFacts | null;
};

const fetchReadOf = ({ fetch }: FetchParams): FactRead | null => {
  if (fetch === null) {
    return null;
  }
  if (fetch.hasFailed && !fetch.isLoading) {
    return 'failed';
  }
  return fetch.isFetched ? 'read' : 'reading';
};

type GithubFactsParams = {
  readonly github: MountGithubState | undefined;
};

const githubFactsOf = ({ github }: GithubFactsParams): FetchFacts | null =>
  github === undefined
    ? null
    : {
        isFetched: github.fetchedAt !== null,
        isLoading: github.loading,
        hasFailed: github.failedAt !== null || github.error !== null,
      };

type RequestFactsParams = {
  readonly request: MountRequestState | undefined;
};

const requestFactsOf = ({ request }: RequestFactsParams): FetchFacts | null =>
  request === undefined
    ? null
    : {
        isFetched: request.fetchedAt !== null,
        isLoading: request.loading,
        hasFailed: request.failedAt != null || request.error !== null,
      };

type HostParams = {
  readonly state: AppState;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

const readHostOf = ({ state, sessionId, mountId }: HostParams): PullRequestHost => {
  const request = state.mountRequests?.[mountId];
  if (request !== undefined) {
    return request.kind;
  }
  return requestHostOf({ state, sessionId, mountId });
};

const NO_IDS: ReadonlySet<string> = new Set();

export const useMountReads = ({
  sessionId,
  mounts,
  targets,
  statuses,
  pending,
}: Params): MountReads => {
  const remoteReadByMount = useAppStore(
    useShallow((state) =>
      Object.fromEntries(
        mounts.map((mount): [string, FactRead] => {
          const isOfflineGithub =
            state.githubStatus?.available === false &&
            readHostOf({ state, sessionId, mountId: mount.mountId }) === 'github';
          if (isOfflineGithub) {
            return [mount.mountId, 'read'];
          }
          const reads = [
            fetchReadOf({ fetch: githubFactsOf({ github: state.mountGithub?.[mount.mountId] }) }),
            fetchReadOf({
              fetch: requestFactsOf({ request: state.mountRequests?.[mount.mountId] }),
            }),
          ].filter((read): read is FactRead => read !== null);
          if (reads.includes('read')) {
            return [mount.mountId, 'read'];
          }
          if (reads.includes('reading') || reads.length === 0) {
            return [mount.mountId, 'reading'];
          }
          return [mount.mountId, 'failed'];
        }),
      ),
    ),
  );
  const pushReadByPath = useMemo(() => {
    const byPath = new Map<string, FactRead>();
    for (const target of targets) {
      if (pending.has(target.worktreePath)) {
        byPath.set(target.worktreePath, 'reading');
        continue;
      }
      if (statuses.has(target.worktreePath)) {
        byPath.set(target.worktreePath, 'read');
        continue;
      }
      byPath.set(
        target.worktreePath,
        isWorktreeStatusSettled(worktreeStatusKey(target)) ? 'failed' : 'reading',
      );
    }
    return byPath;
  }, [pending, statuses, targets]);
  const [expired, setExpired] = useState<ReadonlySet<string>>(NO_IDS);
  const [retrying, setRetrying] = useState<ReadonlySet<string>>(NO_IDS);
  const { unreadMountIds, failedMountIds } = useMemo(() => {
    const unread = new Set<string>();
    const failed = new Set<MountId>();
    for (const mount of mounts) {
      if (!mount.isReadable) {
        continue;
      }
      const push =
        mount.worktreePath === null ? 'read' : (pushReadByPath.get(mount.worktreePath) ?? 'read');
      const read = mountReadOf({
        push,
        remote: remoteReadByMount[mount.mountId] ?? 'reading',
      });
      const isExpired = expired.has(mount.mountId);
      if (isExpired || (read === 'failed' && !retrying.has(mount.mountId))) {
        failed.add(mount.mountId);
        continue;
      }
      if (read === 'reading' || retrying.has(mount.mountId)) {
        unread.add(mount.mountId);
      }
    }
    return { unreadMountIds: unread, failedMountIds: failed };
  }, [expired, mounts, pushReadByPath, remoteReadByMount, retrying]);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const running = timers.current;
    for (const mountId of unreadMountIds) {
      if (running.has(mountId)) {
        continue;
      }
      running.set(
        mountId,
        setTimeout(() => {
          running.delete(mountId);
          setExpired((current) => new Set([...current, mountId]));
        }, MOUNT_READ_DEADLINE_MS),
      );
    }
    for (const [mountId, timer] of running) {
      if (!unreadMountIds.has(mountId)) {
        clearTimeout(timer);
        running.delete(mountId);
      }
    }
  }, [unreadMountIds]);
  useEffect(() => {
    const running = timers.current;
    return () => {
      for (const timer of running.values()) {
        clearTimeout(timer);
      }
      running.clear();
    };
  }, []);
  const attempts = useRef(new Map<string, number>());
  const worktreePathByMount = useMemo(
    () => new Map(mounts.map((mount) => [mount.mountId, mount.worktreePath])),
    [mounts],
  );
  const retry = useCallback(
    ({ mountId }: RetryMountReadParams) => {
      const worktreePath = worktreePathByMount.get(mountId) ?? null;
      setExpired((current) => new Set([...current].filter((id) => id !== mountId)));
      setRetrying((current) => new Set([...current, mountId]));
      const attempt = (attempts.current.get(mountId) ?? 0) + 1;
      attempts.current.set(mountId, attempt);
      const state = useAppStore.getState();
      const reads: Array<Promise<unknown>> = [
        refreshMountRequests({
          get: useAppStore.getState,
          host: readHostOf({ state, sessionId, mountId }),
          sessionId,
          options: { mountId, force: true },
        }),
      ];
      if (worktreePath !== null) {
        reads.push(refreshWorktreeStatuses({ worktreePaths: [worktreePath] }));
      }
      void Promise.allSettled(reads).then(() => {
        if (attempts.current.get(mountId) !== attempt) {
          return;
        }
        setRetrying((current) => new Set([...current].filter((id) => id !== mountId)));
      });
    },
    [sessionId, worktreePathByMount],
  );
  return { unreadMountIds, failedMountIds, retry };
};
