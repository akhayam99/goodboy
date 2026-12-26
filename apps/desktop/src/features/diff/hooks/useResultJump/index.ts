import { useCallback, useMemo, useRef, useState } from 'react';
import type { DiffComments, DiffThread } from '../../components/DiffView/types';
import { goneThreadsOf } from '../../lib/goneThreads';
import { waitingThreadsOf } from '../../lib/waitingThreadsOf';
import type { ReviewState } from '../useReviewState';
import type { SessionDiff } from '../useSessionDiff';

type Params = {
  readonly review: ReviewState;
  readonly diff: SessionDiff;
};

type DiffJump = {
  readonly path: string;
  readonly threadId: string | null;
  readonly line: number | null;
};

type ThreadParams = {
  readonly thread: DiffThread;
};

export type ResultJump = {
  readonly comments: DiffComments;
  readonly waiting: ReadonlyArray<DiffThread>;
  readonly goToThread: (params: ThreadParams) => void;
  readonly hasGoneThreads: boolean;
  readonly focusPath: string | null;
  readonly focusThreadId: string | null;
  readonly focusLine: number | null;
  readonly clearFocus: () => void;
};

export const useResultJump = ({ review, diff }: Params): ResultJump => {
  const { allFiles, clearFilters } = review;
  const shownFiles = review.tree.files;
  const threads = review.comments.threads;
  const isWholeDiff = diff.view.kind === 'branch';
  const isDiffRead = !diff.loading && diff.error === null;
  const paths = useMemo(() => allFiles.map((file) => file.path), [allFiles]);
  const allPaths = isDiffRead && isWholeDiff ? paths : null;
  const hasGoneThreads = useMemo(
    () => goneThreadsOf({ threads, allPaths }).length > 0,
    [allPaths, threads],
  );
  const waiting = useMemo(
    () => waitingThreadsOf({ threads, paths, isWholeDiff }),
    [isWholeDiff, paths, threads],
  );
  const [jump, setJump] = useState<DiffJump | null>(null);
  const jumpRef = useRef(jump);
  jumpRef.current = jump;

  const goToThread = useCallback(
    ({ thread }: ThreadParams) => {
      const isFilteredOut =
        paths.includes(thread.filePath) &&
        !shownFiles.some((file) => file.path === thread.filePath);
      if (isFilteredOut) {
        clearFilters();
      }
      setJump({ path: thread.filePath, threadId: thread.id, line: null });
    },
    [clearFilters, paths, shownFiles],
  );

  const clearDiffFocus = diff.clearFocus;
  const clearFocus = useCallback(() => {
    if (jumpRef.current !== null) {
      setJump(null);
      return;
    }
    clearDiffFocus();
  }, [clearDiffFocus]);

  const comments = useMemo<DiffComments>(
    () => ({
      ...review.comments,
      allPaths,
      onGoToComment: ({ threadId }) => {
        const thread = threads.find((candidate) => candidate.fixTarget?.threadId === threadId);
        if (thread !== undefined) {
          goToThread({ thread });
        }
      },
      onShowInDiff: ({ path, line }) => {
        if (!shownFiles.some((file) => file.path === path)) {
          clearFilters();
        }
        setJump({ path, threadId: null, line });
      },
      hasDiffPlace: ({ path }) => paths.includes(path),
    }),
    [allPaths, clearFilters, goToThread, paths, review.comments, shownFiles, threads],
  );

  return {
    comments,
    waiting,
    goToThread,
    hasGoneThreads,
    focusPath: jump === null ? diff.focusPath : jump.path,
    focusThreadId: jump === null ? diff.focusThreadId : jump.threadId,
    focusLine: jump?.line ?? null,
    clearFocus,
  };
};
