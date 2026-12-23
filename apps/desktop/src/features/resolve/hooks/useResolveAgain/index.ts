import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { useCallback } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { ResolveQueueRow } from '../../buildResolveQueueRows';
import { launchChoiceOf } from '../../launchChoice';
import { startBatch } from '../../startBatch';
import { useFixStartedToast } from '../useFixStartedToast';

type Params = {
  readonly sessionId: SessionId;
  readonly rows: ReadonlyArray<ResolveQueueRow>;
};

export type ResolveAgainOutcome = 'started' | 'missing' | 'failed';

export type ResolveAgainParams = {
  readonly threadId: string;
  readonly instruction: string;
  readonly isOnReadyFix?: boolean;
};

export const useResolveAgain = ({
  sessionId,
  rows,
}: Params): ((params: ResolveAgainParams) => Promise<ResolveAgainOutcome>) => {
  const continueResolveThreads = useAppStore((s) => s.continueResolveThreads);
  const replyToReadyFix = useAppStore((s) => s.replyToReadyFix);
  const reportError = useAppStore((s) => s.reportError);
  const announceStart = useFixStartedToast();
  const picked = useAppStore((s) => s.resolveQueueView[sessionId]?.lastRouting ?? null);

  return useCallback(
    async ({
      threadId,
      instruction,
      isOnReadyFix = false,
    }: ResolveAgainParams): Promise<ResolveAgainOutcome> => {
      const row = rows.find((candidate) => candidate.thread.threadId === threadId) ?? null;
      if (row === null || row.attempt === null || row.commentThread === null) {
        return 'missing';
      }
      try {
        if (isOnReadyFix) {
          await replyToReadyFix({ sessionId, threadId, hint: instruction });
          return 'started';
        }
        if (picked !== null && picked.model !== row.attempt.model) {
          const started = await startBatch({
            getState: useAppStore.getState,
            sessionId,
            threadIds: [threadId],
            launchChoice: launchChoiceOf({ routing: picked, commitStyle: null, hint: instruction }),
          });
          announceStart({ sessionId, started, count: 1, isModelChange: true });
          return 'started';
        }
        await continueResolveThreads({ sessionId, threadIds: [threadId], hint: instruction });
        return 'started';
      } catch (error) {
        void reportError({
          recovery: CHECK_STATE,
          title: isOnReadyFix ? "Couldn't send the reply" : "Couldn't retry the fix",
          error,
          sessionId,
        });
        return 'failed';
      }
    },
    [announceStart, continueResolveThreads, picked, replyToReadyFix, reportError, rows, sessionId],
  );
};
