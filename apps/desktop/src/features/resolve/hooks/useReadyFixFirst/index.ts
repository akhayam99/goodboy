import { useMemo } from 'react';
import type { ResolveAttempt } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { attemptLanePathOf, readyFixBlocking } from '../../../../store/slices/resolve/resolveLane';

type Params = {
  readonly attempt: ResolveAttempt | null;
};

export const useReadyFixFirst = ({ attempt }: Params): string | null => {
  const sessionId = attempt?.sessionId ?? null;
  const candidates = useAppStore((s) =>
    sessionId === null ? undefined : s.sessionResolveCandidates[sessionId],
  );
  const attempts = useAppStore((s) =>
    sessionId === null ? undefined : s.sessionResolveAttempts[sessionId],
  );
  const queue = useAppStore((s) =>
    sessionId === null ? undefined : s.sessionResolveQueueItems[sessionId],
  );
  return useMemo(() => {
    const worktreePath = attempt === null ? null : attemptLanePathOf({ attempt });
    if (
      attempt === null ||
      attempt.phase !== 'queued' ||
      worktreePath === null ||
      candidates === undefined
    ) {
      return null;
    }
    const blocker = readyFixBlocking({
      candidates,
      attempts: attempts ?? [],
      worktreePath,
      threadIds: attempt.threadIds,
    });
    const itemId = candidates.find((entry) => entry.candidate.id === blocker?.id)?.items[0]
      ?.queueItemId;
    return queue?.find((entry) => entry.item.id === itemId)?.thread.threadId ?? null;
  }, [attempt, attempts, candidates, queue]);
};
