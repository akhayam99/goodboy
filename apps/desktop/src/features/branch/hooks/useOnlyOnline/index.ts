import { useEffect, useState } from 'react';
import type { MountId, WorktreeStatus } from '@goodboy/types';
import { distanceBehind } from '../../../../shared/lib/gitStatus';
import {
  loadOnlyOnline,
  readOnlyOnline,
  type OnlineCommit,
} from '../../../../store/runtime/worktreeStatuses/onlyOnline';

type Params = {
  readonly mountId: MountId | null;
  readonly worktreePath: string | null;
  readonly workspaceId: string | null;
  readonly projectId: string | null;
  readonly status: Pick<WorktreeStatus, 'branch' | 'head' | 'upstreamDistance'> | null;
};

type Read = {
  readonly key: string;
  readonly commits: ReadonlyArray<OnlineCommit> | null;
};

export const useOnlyOnline = ({
  mountId,
  worktreePath,
  workspaceId,
  projectId,
  status,
}: Params): ReadonlyArray<OnlineCommit> | null => {
  const branch = status?.branch ?? null;
  const head = status?.head ?? null;
  const onlineAhead =
    status === null ? 0 : (distanceBehind({ distance: status.upstreamDistance }) ?? 0);
  const isDue = mountId !== null && worktreePath !== null && branch !== null && onlineAhead > 0;
  const key = isDue ? [mountId, branch, head, onlineAhead].join(' ') : '';
  const [read, setRead] = useState<Read | null>(null);

  useEffect(() => {
    if (!isDue || mountId === null || worktreePath === null || branch === null) {
      return;
    }
    let isCurrent = true;
    loadOnlyOnline({ mountId, worktreePath, branch, workspaceId, projectId })
      .then(() => {
        if (isCurrent) {
          setRead({ key, commits: readOnlyOnline({ mountId, branch }) });
        }
      })
      .catch(() => {
        if (isCurrent) {
          setRead({ key, commits: null });
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [branch, isDue, key, mountId, projectId, workspaceId, worktreePath]);

  return isDue && read?.key === key ? read.commits : null;
};
