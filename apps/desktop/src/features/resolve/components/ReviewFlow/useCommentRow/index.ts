import { useEffect, useMemo, useRef, useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { ResolveCandidate, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { launchKeyOf } from '../../../../../store/slices/resolve/resolveLaunch';
import type { ResolveCandidateWithItems } from '../../../../../store/slices/resolve/state';
import { usePendingAction } from '../../../../../shared/hooks/usePendingAction';
import { threadMountIdOf } from '../../../../../store/slices/review-source/threadMountIdOf';
import {
  commentRowResultOf,
  type CommentRowResult,
  type CommentRowResultKind,
} from '../../../commentRowResultOf';
import { commentOutcomeOfRow } from '../../../reviewCommentState';
import { causeOfAttempt } from '../../../failureSentence';
import { selectResolveCandidate } from '../../../selectResolveCandidate';
import { isReportedError } from '../../../../../store/slices/notifications/reportedError';
import { fixFolderWaitOf } from '../../../fixFolderWaitOf';
import { startFixes } from '../../../startFixes';
import { useFixStartedToast } from '../../../hooks/useFixStartedToast';
import type { ReviewEntry } from '../useReviewEntries';

type Params = {
  readonly sessionId: SessionId;
  readonly entry: ReviewEntry;
};

export type CommentRow = {
  readonly result: CommentRowResult | null;
  readonly candidate: ResolveCandidate | null;
  readonly isStarting: boolean;
  readonly isApplying: boolean;
  readonly isDiscarding: boolean;
  readonly folderWait: string | null;
  readonly refusal: string | null;
  readonly fix: () => void;
  readonly retry: () => void;
  readonly apply: () => void;
  readonly discard: () => void;
};

type Refusal = {
  readonly kind: CommentRowResultKind | null;
  readonly text: string;
};

type DecideParams = {
  readonly task: () => Promise<unknown>;
};

const NO_CANDIDATES: ReadonlyArray<ResolveCandidateWithItems> = [];

const COMMENT_ROW_SCOPE = 'comment-row';

const COMMENT_ROW_FAILURE = {
  fix: "Couldn't start the fix",
  retry: "Couldn't retry the fix",
  apply: "Couldn't apply the fix",
  discard: "Couldn't discard the fix",
  noAttempt: 'This comment has no fix to retry. Start a new one with Fix',
} as const;

export const useCommentRow = ({ sessionId, entry }: Params): CommentRow => {
  const { threadId } = entry;
  const pending = usePendingAction({ sessionId, scope: COMMENT_ROW_SCOPE });
  const announceStart = useFixStartedToast();
  const candidates = useAppStore((s) => s.sessionResolveCandidates[sessionId] ?? NO_CANDIDATES);
  const itemId = entry.row.item.id;
  const candidate = useMemo(
    () => selectResolveCandidate({ candidates, itemId }),
    [candidates, itemId],
  );
  const startKey = `comment.fix:${threadId}`;
  const applyKey = `comment.apply:${threadId}`;
  const discardKey = `comment.discard:${threadId}`;
  const isApplying = pending.pendingKeys.has(applyKey);
  const isDiscarding = pending.pendingKeys.has(discardKey);
  const attempt = entry.row.attempt;
  const notApplied = useMemo(
    () =>
      candidates.find(
        (item) =>
          item.isNotApplied === true && item.items.some((member) => member.queueItemId === itemId),
      ),
    [candidates, itemId],
  );
  const result = commentRowResultOf({
    state: entry.state,
    resolveWord: entry.resolveWord,
    fix: entry.fix,
    isStopped: causeOfAttempt({ attempt }) === 'stopped',
    isPushing: entry.row.thread.stage === 'publishing',
    isNotApplied: notApplied !== undefined,
    isChangedByYou: notApplied?.notAppliedWhy === 'changed',
    outcome: commentOutcomeOfRow({ row: entry.row }),
    isNote: entry.row.thread.originKind === 'diff_comment',
  });
  const kind = result?.kind ?? null;
  const folderWait = useAppStore((s) =>
    fixFolderWaitOf({ state: s, sessionId, threadIds: [threadId] }),
  );
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (folderWait !== null && refusal !== null) {
      setRefusal(null);
    }
  }, [folderWait, refusal]);
  const decide = async ({ task }: DecideParams): Promise<void> => {
    setRefusal(null);
    try {
      await task();
    } catch (error) {
      if (!isMounted.current || isReportedError(error)) {
        throw error;
      }
      setRefusal({ kind, text: formatError(error) });
    }
  };
  const fix = (): void =>
    void pending.run({
      key: startKey,
      failureTitle: COMMENT_ROW_FAILURE.fix,
      task: async () => {
        const getState = useAppStore.getState;
        const mountId = threadMountIdOf({ state: getState(), sessionId, threadId });
        const started = await startFixes({ getState, sessionId, mountId, threadIds: [threadId] });
        announceStart({ sessionId, started, count: 1 });
      },
    });
  const retry = (): void =>
    void pending.run({
      key: startKey,
      failureTitle: COMMENT_ROW_FAILURE.retry,
      task: async () => {
        if (attempt === null) {
          throw new Error(COMMENT_ROW_FAILURE.noAttempt);
        }
        await useAppStore.getState().retryCouldntFix({
          sessionId,
          launchId: launchKeyOf({ attempt }),
          threadIds: [threadId],
        });
      },
    });
  const apply = (): void => {
    if (isDiscarding || folderWait !== null) {
      return;
    }
    void pending.run({
      key: applyKey,
      failureTitle: COMMENT_ROW_FAILURE.apply,
      task: () =>
        decide({
          task: async () => {
            const { failures } = await useAppStore
              .getState()
              .acceptReviewComments({ sessionId, threadIds: [threadId] });
            const [failure] = failures;
            if (failure !== undefined) {
              throw new Error(failure.message);
            }
          },
        }),
    });
  };
  const worktreePath = candidate?.worktreePath ?? null;
  const discard = (): void => {
    if (isApplying) {
      return;
    }
    void pending.run({
      key: discardKey,
      failureTitle: COMMENT_ROW_FAILURE.discard,
      task: () =>
        decide({
          task: () =>
            useAppStore.getState().discardProposedFix({ sessionId, threadId, worktreePath }),
        }),
    });
  };
  return {
    result,
    candidate,
    isStarting: pending.pendingKeys.has(startKey),
    isApplying,
    isDiscarding,
    folderWait,
    refusal: refusal?.kind === kind ? refusal.text : null,
    fix,
    retry,
    apply,
    discard,
  };
};
