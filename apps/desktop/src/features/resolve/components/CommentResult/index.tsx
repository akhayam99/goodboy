import { useMemo, useState, type ReactNode } from 'react';
import type { ResolveAttempt, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { ResolveCandidateWithItems } from '../../../../store/slices/resolve/state';
import { COMMENT_RESULT_COPY } from '../../commentOutcomeCopy';
import { firstChangedLineOf, type ChangedLine } from '../../firstChangedLineOf';
import { useResolveCandidateDiff } from '../../hooks/useResolveCandidateDiff';
import { holdsReadyNoteFix } from '../../holdsReadyNoteFix';
import { ResolverQuestionCard } from '../../ResolverQuestionCard';
import { ResolverQuestionFrame } from '../../ResolverQuestionFrame';
import { candidateHeadSha } from '../../selectResolveCandidate';
import { threadLocationOf } from '../../threadLocationOf';
import { sharedCandidateThreadIds } from '../../sharedCandidateThreadIds';
import { useCommentRow } from '../ReviewFlow/useCommentRow';
import type { ReviewEntry } from '../ReviewFlow/useReviewEntries';
import { CommentResultActions } from './CommentResultActions';
import { CommentResultAnswer } from './CommentResultAnswer';
import { CommentResultChange, type ChangeOnDiff, type CommentTarget } from './CommentResultChange';
import { CommentResultReply } from './CommentResultReply';

type Props = {
  readonly sessionId: SessionId;
  readonly entry: ReviewEntry;
  readonly entries: ReadonlyArray<ReviewEntry>;
  readonly isActionless?: boolean;
  readonly fallback?: ReactNode;
  readonly onGoToComment?: ((target: CommentTarget) => void) | undefined;
  readonly onShowInDiff?: ((place: ChangedLine) => void) | undefined;
  readonly canShowInDiff?: ((place: ChangedLine) => boolean) | undefined;
  readonly isOnDiff?: boolean;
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
  canShowInDiff,
  isOnDiff = false,
}: Props) => {
  const row = useCommentRow({ sessionId, entry });
  const candidates = useAppStore((s) => s.sessionResolveCandidates[sessionId] ?? NO_CANDIDATES);
  const attempts = useAppStore((s) => s.sessionResolveAttempts[sessionId] ?? NO_ATTEMPTS);
  const pendingReply = useAppStore(
    (s) => s.resolveItemDrafts[sessionId]?.[entry.threadId]?.instruction ?? '',
  );
  const openDrawer = useAppStore((s) => s.openDrawer);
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

  if (entry.state === 'needs' && isActionless) {
    return (
      <ResolverQuestionFrame
        threadId={entry.threadId}
        question={entry.row.thread.question ?? null}
        isPlain={isOnDiff}
      />
    );
  }
  if (entry.state === 'needs') {
    return <ResolverQuestionCard sessionId={sessionId} row={entry.row} isPlain={isOnDiff} />;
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
  const place = target !== null && canShowInDiff?.(target) !== false ? target : null;
  const { candidate } = row;
  const path = threadLocationOf({ row: entry.row })?.path ?? null;
  const onDiff: ChangeOnDiff | null =
    !isOnDiff || path === null || candidate === null
      ? null
      : {
          path,
          onOpenFile: ({ file }) =>
            openDrawer({
              kind: 'file-diff',
              sessionId,
              payload: {
                source: { kind: 'worktree', worktreePath: candidate.worktreePath },
                path: file.path,
                whole: {
                  file,
                  oldRev: candidate.baseSha,
                  newRev: candidateHeadSha({ candidate }),
                  baseBranch: null,
                },
              },
            }),
        };
  return (
    <div
      role="group"
      aria-label={COMMENT_RESULT_COPY.label}
      data-comment-result={kind}
      className="flex min-w-0 flex-col gap-tight"
    >
      {kind === 'failed' && result.detail !== null && (
        <p className="text-meta text-muted-foreground">{result.detail}</p>
      )}
      {kind === 'notApplied' && result.detail !== null && (
        <p className="text-meta text-muted-foreground">{result.detail}</p>
      )}
      <CommentResultAnswer
        sessionId={sessionId}
        entry={entry}
        isEditable={isEditable}
        isPlain={isOnDiff}
      />
      {hasChange && (
        <CommentResultChange
          diff={diff}
          isFolded={kind === 'applied'}
          members={members}
          onDiff={onDiff}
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
          isOnDiff={isOnDiff || onShowInDiff !== undefined}
          isInCode={isOnDiff}
          onShowInDiff={
            isOnDiff || onShowInDiff === undefined || place === null
              ? null
              : () => onShowInDiff(place)
          }
        />
      )}
      {!isActionless && isReplyOpen && kind !== 'applied' && (
        <CommentResultReply
          sessionId={sessionId}
          entry={entry}
          entries={entries}
          isOnReadyFix={holdsReadyNoteFix({ attempt: entry.row.attempt, itemId, candidates })}
          onClose={() => setIsReplyOpen(false)}
        />
      )}
    </div>
  );
};
