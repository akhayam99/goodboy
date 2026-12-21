import { useMemo } from 'react';
import type { ResolveAttempt, ResolveThread, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { liveThreadsOf } from '../../../../store/slices/resolve/liveThreads/liveThreadsOf';
import { useReviewEntries } from '../../../resolve/components/ReviewFlow/useReviewEntries';
import {
  resolveFactsByAgentId,
  withoutStaleAttempts,
  withoutWorkflowStepAttempts,
  type ResolveActivityFacts,
} from '../../timeline/resolveActivity';

const EMPTY_ATTEMPTS: ReadonlyArray<ResolveAttempt> = [];
const EMPTY_THREADS: ReadonlyArray<ResolveThread> = [];
const KEY_SEPARATOR = '\n';

export type ResolveActivity = {
  readonly factsByAgentId: ReadonlyMap<string, ResolveActivityFacts>;
};

export const useResolveActivity = ({
  sessionId,
}: {
  readonly sessionId: SessionId;
}): ResolveActivity => {
  const allAttempts = useAppStore((s) => s.sessionResolveAttempts[sessionId] ?? EMPTY_ATTEMPTS);
  const agents = useAppStore((s) => s.sessionPhaseRuns[sessionId]);
  const attempts = useMemo(
    () => withoutWorkflowStepAttempts({ attempts: allAttempts, agents }),
    [allAttempts, agents],
  );
  const { entries } = useReviewEntries({ sessionId, scope: 'all' });
  const staleThreadKey = useAppStore((s) => {
    const threads = s.sessionResolveThreads[sessionId] ?? EMPTY_THREADS;
    const live = new Set(
      liveThreadsOf({ state: s, sessionId, threads }).map((thread) => thread.threadId),
    );
    return threads
      .filter((thread) => !live.has(thread.threadId))
      .map((thread) => thread.threadId)
      .join(KEY_SEPARATOR);
  });
  return useMemo(() => {
    const stale = new Set(staleThreadKey === '' ? [] : staleThreadKey.split(KEY_SEPARATOR));
    return {
      factsByAgentId: resolveFactsByAgentId({
        attempts: withoutStaleAttempts({ attempts, staleThreadIds: stale }),
        reviews: entries
          .filter((entry) => !stale.has(entry.threadId))
          .map((entry) => ({
            threadId: entry.threadId,
            state: entry.state,
            word: entry.word,
            isPushFailure: entry.resolveWord === 'push_failed',
            path: entry.row.reviewerNote?.path ?? null,
            line: entry.row.reviewerNote?.line ?? null,
          })),
      }),
    };
  }, [attempts, entries, staleThreadKey]);
};
