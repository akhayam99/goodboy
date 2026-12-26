import { useEffect, useMemo } from 'react';
import type { PrReviewDraft, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { selectMountForPath } from '../../../../store/slices/project-mounts/selectors';
import { isFileLevelDraft } from '../../../../store/slices/review-drafts/fileLevel';
import { isDraftOnTarget } from '../../../../store/slices/review-drafts/resolveReviewTarget';
import { mountReviewOf } from '../../../review/mountReviewOf';
import { draftThread } from '../../lib/draftThreads';
import type { DiffComments, DiffThread } from '../../components/DiffView/types';
import type { SessionDiff } from '../useSessionDiff';
import { useDiffNotes } from '../useDiffNotes';
import { useDiffReviewThreads } from '../useDiffReviewThreads';
import { useFileReview, type FileReview } from '../useFileReview';

type Params = {
  readonly sessionId: SessionId;
  readonly worktreePath: string | null;
  readonly diff: SessionDiff;
};

export type ReviewState = FileReview & {
  readonly comments: DiffComments;
};

const NO_THREADS: ReadonlyArray<DiffThread> = [];

export const useReviewState = ({ sessionId, worktreePath, diff }: Params): ReviewState => {
  const noteComments = useDiffNotes({ sessionId });
  const mountId = useAppStore(
    (s) => selectMountForPath({ state: s, sessionId, path: worktreePath })?.mountId ?? null,
  );
  const review = useDiffReviewThreads({ sessionId, mountId });
  const reviewThreads = review.threads;
  const reviewTarget = useAppStore((state) => mountReviewOf({ state, sessionId, mountId }).target);
  const hasPullRequest = reviewTarget !== null;
  const reviewDrafts = useAppStore(
    (s) => s.reviewDrafts[sessionId] ?? (EMPTY_ARRAY as ReadonlyArray<PrReviewDraft>),
  );
  const loadReviewDrafts = useAppStore((s) => s.loadReviewDrafts);
  const updateReviewDraft = useAppStore((s) => s.updateReviewDraft);
  const discardReviewDraft = useAppStore((s) => s.discardReviewDraft);

  useEffect(() => {
    if (hasPullRequest) {
      void loadReviewDrafts(sessionId);
    }
  }, [hasPullRequest, loadReviewDrafts, sessionId]);

  const fileDraftThreads = useMemo(
    () =>
      reviewTarget === null
        ? NO_THREADS
        : reviewDrafts
            .filter(
              (draft) =>
                draft.status === 'draft' &&
                isFileLevelDraft({ draft }) &&
                isDraftOnTarget({ draft, target: reviewTarget }),
            )
            .map(draftThread),
    [reviewDrafts, reviewTarget],
  );

  const comments = useMemo<DiffComments>(() => {
    const threads = [...noteComments.threads, ...reviewThreads, ...fileDraftThreads];
    const withHost: DiffComments = {
      ...noteComments,
      threads,
      onReply: review.onReply,
      onResolve: review.onResolve,
      onOpenInComments: review.onOpenInComments,
    };
    if (fileDraftThreads.length === 0) {
      return withHost;
    }
    const draftIds = new Set(fileDraftThreads.map((thread) => thread.id));
    return {
      ...withHost,
      onEdit: (id, body) => {
        if (draftIds.has(id)) {
          return updateReviewDraft(id, body);
        }
        return noteComments.onEdit?.(id, body) ?? Promise.resolve();
      },
      onDelete: (id) => {
        if (draftIds.has(id)) {
          void discardReviewDraft(id);
          return;
        }
        noteComments.onDelete?.(id);
      },
    };
  }, [
    discardReviewDraft,
    fileDraftThreads,
    noteComments,
    review,
    reviewThreads,
    updateReviewDraft,
  ]);
  const files = useFileReview({
    sessionId,
    mountId,
    files: diff.files,
    threads: comments.threads,
    viewed: diff.viewed,
    focusPath: diff.focusPath,
  });
  return { ...files, comments };
};
