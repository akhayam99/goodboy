import { useMemo, useState, type ReactNode } from 'react';
import type { ResolveAttempt, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { ResolveCandidateWithItems } from '../../../../store/slices/resolve/state';
import { COMMENT_RESULT_COPY } from '../../commentOutcomeCopy';
import { firstChangedLineOf, type ChangedLine } from '../../firstChangedLineOf';
import { useResolveCandidateDiff } from '../../hooks/useResolveCandidateDiff';
import { replyBlockerOf } from '../../replyBlockerOf';
import { ResolverQuestionCard } from '../../ResolverQuestionCard';
import { sharedCandidateThreadIds } from '../../sharedCandidateThreadIds';
import { useCommentRow } from '../ReviewFlow/useCommentRow';
import type { ReviewEntry } from '../ReviewFlow/useReviewEntries';
import { CommentResultActions } from './CommentResultActions';
import { CommentResultAnswer } from './CommentResultAnswer';
import { CommentResultChange, type CommentTarget } from './CommentResultChange';
import { CommentResultReply } from './CommentResultReply';

type Props = {
  readonly sessionId: SessionId;
  readonly entry: ReviewEntry;
  readonly entries: ReadonlyArray<ReviewEntry>;
  readonly isActionless?: boolean;
  readonly fallback?: ReactNode;
  readonly onGoToComment?: ((target: CommentTarget) => void) | undefined;
  readonly onShowInDiff?: ((place: ChangedLine) => void) | undefined;
};

const NO_CANDIDATES: ReadonlyArray<ResolveCandidateWithItems> = [];
const NO_ATTEMPTS: ReadonlyArray<ResolveAttempt> = [];

export const CommentResult = ({
  sessionId,
  entry,
  entries,
  isActionless = false,
  fallback = null,
  onGoToComment,
  onShowInDiff,
}: Props) => {
  const row = useCommentRow({ sessionId, entry });
  const candidates = useAppStore((s) => s.sessionResolveCandidates[sessionId] ?? NO_CANDIDATES);
  const attempts = useAppStore((s) => s.sessionResolveAttempts[sessionId] ?? NO_ATTEMPTS);
  const pendingReply = useAppStore(
    (s) => s.resolveItemDrafts[sessionId]?.[entry.threadId]?.instruction ?? '',
  );
  const [isReplyOpen, setIsReplyOpen] = useState(pendingReply !== '');
  const itemId = entry.row.item.id;
  const diff = useResolveCandidateDiff({ candidate: row.candidate, row: entry.row });
  const members = useMemo(
    () =>
      sharedCandidateThreadIds({
        queueItemId: itemId,
        candidates,
        rows: entries.map((candidate) => candidate.row),
      }),
    [candidates, entries, itemId],
  );

  if (entry.state === 'needs') {
    return <ResolverQuestionCard sessionId={sessionId} row={entry.row} />;
  }
  const { result } = row;
  if (result === null) {
    return fallback;
  }
  const { kind } = result;
  const isNote = entry.row.thread.originKind === 'diff_comment';
  const isOpenResult = kind === 'fixReady' || kind === 'notApplied' || kind === 'answered';
  const isEditable = !isNote && !isActionless && isOpenResult && entry.remote === null;
  const hasChange = row.candidate !== null && kind !== 'answered' && kind !== 'failed';
  const target = firstChangedLineOf({ files: diff.files });
  const blockerItemId = replyBlockerOf({
    attempt: entry.row.attempt,
    itemId,
    candidates,
    attempts,
  });

  return (
    <div
      role="group"
      aria-label={COMMENT_RESULT_COPY.label}
      data-comment-result={kind}
      className="flex min-w-0 flex-col gap-tight"
    >
      {kind === 'failed' && result.detail !== null && (
        <p className="text-meta text-danger">{result.detail}</p>
      )}
      {kind === 'notApplied' && result.detail !== null && (
        <p className="text-meta text-muted-foreground">{result.detail}</p>
      )}
      <CommentResultAnswer sessionId={sessionId} entry={entry} isEditable={isEditable} />
      {hasChange && (
        <CommentResultChange
          files={diff.files}
          isLoading={diff.isLoading}
          error={diff.error}
          isOffTarget={diff.isOffTarget}
          isFolded={kind === 'applied'}
          members={members}
          onGoToComment={onGoToComment}
        />
      )}
      {!isActionless && (
        <CommentResultActions
          sessionId={sessionId}
          entry={entry}
          kind={kind}
          row={row}
          applyCount={members.length + 1}
          isReplyOpen={isReplyOpen}
          onToggleReply={() => setIsReplyOpen((isOpen) => !isOpen)}
          onShowInDiff={
            onShowInDiff === undefined || target === null ? null : () => onShowInDiff(target)
          }
        />
      )}
      {!isActionless && isReplyOpen && kind !== 'applied' && (
        <CommentResultReply
          sessionId={sessionId}
          entry={entry}
          entries={entries}
          blockerItemId={blockerItemId}
          onClose={() => setIsReplyOpen(false)}
        />
      )}
    </div>
  );
};
