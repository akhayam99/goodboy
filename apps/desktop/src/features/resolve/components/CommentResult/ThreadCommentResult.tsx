import type { SessionId } from '@goodboy/types';
import type { ChangedLine } from '../../firstChangedLineOf';
import { useReviewEntries } from '../ReviewFlow/useReviewEntries';
import { CommentResult } from '.';
import type { CommentTarget } from './CommentResultChange';

type Props = {
  readonly sessionId: SessionId;
  readonly threadId: string;
  readonly onGoToComment?: ((target: CommentTarget) => void) | undefined;
  readonly onShowInDiff?: ((place: ChangedLine) => void) | undefined;
};

export const ThreadCommentResult = ({
  sessionId,
  threadId,
  onGoToComment,
  onShowInDiff,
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
      onGoToComment={onGoToComment}
      onShowInDiff={onShowInDiff}
    />
  );
};
