import { useCallback, useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { MountId, SessionId, WorktreeStatus } from '@goodboy/types';
import { useAppStore } from '../../../store';
import {
  isWorktreeStatusSettled,
  refreshWorktreeStatuses,
  worktreeStatusKey,
} from '../../../store/runtime/worktreeStatuses/cache';
import type { MountGithubState } from '../../../store/types';
import type { MountRequestState } from '../../../store/slices/mount-request/state';
import { mountReadOf, type FactRead, type RetryMountReadParams } from '../../lib/mountReadOf';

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
  if (fetch.isFetched) {
    return 'read';
  }
  if (fetch.isLoading) {
    return 'reading';
  }
  return fetch.hasFailed ? 'failed' : 'reading';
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
        hasFailed: request.error !== null,
      };

const NO_IDS: ReadonlySet<string> = new Set();

export const useMountReads = ({
  sessionId,
  mounts,
  targets,
  statuses,
  pending,
}: Params): MountReads => {
  const isGithubOffline = useAppStore((state) => state.githubStatus?.available === false);
  const refreshSessionPr = useAppStore((state) => state.refreshSessionPr);
  const remoteReadByMount = useAppStore(
    useShallow((state) =>
      Object.fromEntries(
        mounts.map((mount): [string, FactRead] => {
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
        github: remoteReadByMount[mount.mountId] ?? 'reading',
        isGithubOffline,
      });
      if (retrying.has(mount.mountId)) {
        unread.add(mount.mountId);
        continue;
      }
      if (read === 'failed' || (read === 'reading' && expired.has(mount.mountId))) {
        failed.add(mount.mountId);
        continue;
      }
      if (read === 'reading') {
        unread.add(mount.mountId);
      }
    }
    return { unreadMountIds: unread, failedMountIds: failed };
  }, [expired, isGithubOffline, mounts, pushReadByPath, remoteReadByMount, retrying]);
  const unreadKey = useMemo(() => [...unreadMountIds].sort().join(','), [unreadMountIds]);
  useEffect(() => {
    if (unreadKey === '') {
      return;
    }
    const timer = setTimeout(() => {
      setExpired((current) => new Set([...current, ...unreadKey.split(',')]));
    }, MOUNT_READ_DEADLINE_MS);
    return () => clearTimeout(timer);
  }, [unreadKey]);
  const worktreePathByMount = useMemo(
    () => new Map(mounts.map((mount) => [mount.mountId, mount.worktreePath])),
    [mounts],
  );
  const retry = useCallback(
    ({ mountId }: RetryMountReadParams) => {
      const worktreePath = worktreePathByMount.get(mountId) ?? null;
      setExpired((current) => new Set([...current].filter((id) => id !== mountId)));
      setRetrying((current) => new Set([...current, mountId]));
      const reads: Array<Promise<unknown>> = [
        refreshSessionPr(sessionId, { mountId, force: true }),
      ];
      if (worktreePath !== null) {
        reads.push(refreshWorktreeStatuses({ worktreePaths: [worktreePath] }));
      }
      void Promise.allSettled(reads).then(() => {
        setRetrying((current) => new Set([...current].filter((id) => id !== mountId)));
      });
    },
    [refreshSessionPr, sessionId, worktreePathByMount],
  );
  return { unreadMountIds, failedMountIds, retry };
};
