import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { SessionId, WorkspaceId } from '@goodboy/types';

const KEEP_ALIVE_CAP = 5;

type Params = {
  readonly workspaceId: WorkspaceId | null;
  readonly currentSessionId: SessionId | null;
};

type Result = {
  readonly renderedIds: ReadonlyArray<SessionId>;
  readonly activeId: SessionId | null;
};

export const useKeepAliveSessions = ({ workspaceId, currentSessionId }: Params): Result => {
  const [keepAliveIds, setKeepAliveIds] = useState<ReadonlyArray<SessionId>>([]);

  useEffect(() => {
    setKeepAliveIds([]);
  }, [workspaceId]);

  useEffect(() => {
    if (currentSessionId === null) {
      return;
    }
    setKeepAliveIds((prev) => {
      if (prev[prev.length - 1] === currentSessionId) {
        return prev;
      }
      const next = [...prev.filter((x) => x !== currentSessionId), currentSessionId];
      return next.length > KEEP_ALIVE_CAP ? next.slice(next.length - KEEP_ALIVE_CAP) : next;
    });
  }, [currentSessionId]);

  const renderedIds = useMemo<ReadonlyArray<SessionId>>(() => {
    if (currentSessionId === null || keepAliveIds.includes(currentSessionId)) {
      return keepAliveIds;
    }
    const merged = [...keepAliveIds, currentSessionId];
    return merged.length > KEEP_ALIVE_CAP ? merged.slice(merged.length - KEEP_ALIVE_CAP) : merged;
  }, [keepAliveIds, currentSessionId]);

  return {
    renderedIds: useDeferredValue(renderedIds),
    activeId: useDeferredValue(currentSessionId),
  };
};
