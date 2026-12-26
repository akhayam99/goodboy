import type { SessionId } from '@goodboy/types';
import type { ChangedLine } from './firstChangedLineOf';
import { useReviewEntries } from './components/ReviewFlow/useReviewEntries';
import { CommentResult } from './components/CommentResult';
import type { CommentTarget } from './components/CommentResult/CommentResultChange';

type Props = {
  readonly sessionId: SessionId;
  readonly threadId: string;
  readonly isActionless?: boolean;
  readonly onGoToComment?: ((target: CommentTarget) => void) | undefined;
  readonly onShowInDiff?: ((place: ChangedLine) => void) | undefined;
  readonly canShowInDiff?: ((place: ChangedLine) => boolean) | undefined;
  readonly isOnDiff?: boolean;
};

export const ThreadCommentResult = ({
  sessionId,
  threadId,
  isActionless = false,
  onGoToComment,
  onShowInDiff,
  canShowInDiff,
  isOnDiff = false,
}: Props) => {
  const { all } = useReviewEntries({ sessionId, scope: 'all' });
  const entry = all.find((candidate) => candidate.threadId === threadId) ?? null;
  if (entry === null) {
    return null;
  }
  return (
    <CommentResult
      sessionId={sessionId}
      entry={entry}
      entries={all}
      isActionless={isActionless}
      onGoToComment={onGoToComment}
      onShowInDiff={onShowInDiff}
      canShowInDiff={canShowInDiff}
      isOnDiff={isOnDiff}
    />
  );
};
