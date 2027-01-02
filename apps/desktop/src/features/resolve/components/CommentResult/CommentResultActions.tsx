import { Button, FieldError } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import { ObjectActionVerb } from '../../../actions/ObjectActionVerb';
import type { FixRunActionTarget } from '../../../actions/types';
import type { CommentRowResultKind } from '../../commentRowResultOf';
import { COMMENT_RESULT_COPY, OUTCOME_ACTION, applyFixesLabel } from '../../commentOutcomeCopy';
import { useResolveItemDraft } from '../../hooks/useResolveItemDraft';
import { postOutcomeReply } from '../../postOutcomeReply';
import { RowFixDiffLink } from '../ReviewFlow/RowFixDiffLink';
import { ThreadOverflowMenu } from '../ReviewFlow/ThreadOverflowMenu';
import type { CommentRow } from '../ReviewFlow/useCommentRow';
import type { ReviewEntry } from '../ReviewFlow/useReviewEntries';

type Props = {
  readonly sessionId: SessionId;
  readonly entry: ReviewEntry;
  readonly kind: CommentRowResultKind;
  readonly row: CommentRow;
  readonly applyCount: number;
  readonly isReplyOpen: boolean;
  readonly onToggleReply: () => void;
  readonly isOnDiff: boolean;
  readonly isInCode: boolean;
  readonly onShowInDiff: (() => void) | null;
};

export const CommentResultActions = ({
  sessionId,
  entry,
  kind,
  row,
  applyCount,
  isReplyOpen,
  onToggleReply,
  isOnDiff,
  isInCode,
  onShowInDiff,
}: Props) => {
  const openDrawer = useAppStore((s) => s.openDrawer);
  const pending = usePendingAction({ sessionId });
  const { item, thread } = entry.row;
  const { threadId } = entry;
  const draft = useResolveItemDraft({ sessionId, threadId, proposal: entry.row.proposal });
  const isNote = thread.originKind === 'diff_comment';
  const agentId = entry.row.attempt?.agentId ?? null;
  const closeKey = `comment.close:${threadId}`;
  const postKey = `comment.post:${threadId}`;
  const resolveKey = `comment.resolve:${threadId}`;
  const isBusy =
    pending.pendingKeys.has(closeKey) ||
    pending.pendingKeys.has(postKey) ||
    pending.pendingKeys.has(resolveKey);
  const reply = (
    <Button
      variant="ghost"
      size="sm"
      data-thread-verb="reply"
      aria-expanded={isReplyOpen}
      disabled={row.isApplying || row.isDiscarding || row.isStarting || isBusy}
      onClick={onToggleReply}
    >
      {OUTCOME_ACTION.reply}
    </Button>
  );
  if (kind === 'fixReady' || kind === 'notApplied') {
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        <Button
          variant="secondary"
          size="sm"
          data-thread-verb="apply"
          isBusy={row.isApplying}
          disabled={row.isDiscarding || row.folderWait !== null}
          onClick={row.apply}
        >
          {kind === 'notApplied'
            ? OUTCOME_ACTION.applyAgain
            : applyFixesLabel({ count: applyCount })}
        </Button>
        {reply}
        <Button
          variant="ghost"
          size="sm"
          isBusy={row.isDiscarding}
          disabled={row.isApplying}
          onClick={row.discard}
        >
          {OUTCOME_ACTION.discard}
        </Button>
        {row.folderWait === null ? null : (
          <p role="status" className="min-w-0 wrap-anywhere text-meta text-muted-foreground">
            {row.folderWait}
          </p>
        )}
        <FieldError
          id={`comment-refusal-${threadId}`}
          error={row.refusal}
          className="w-full wrap-anywhere"
        />
      </div>
    );
  }
  if (kind === 'failed') {
    const openTranscript =
      agentId === null
        ? null
        : () => openDrawer({ kind: 'transcript', sessionId, payload: { agentId } });
    const target: FixRunActionTarget = {
      kind: 'fixRun',
      facts: {
        stop: null,
        transcriptNote: null,
        onOpenTranscript: openTranscript,
        startOverNote: OUTCOME_ACTION.startOverNote,
        onStartOver: row.fix,
      },
    };
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        <Button
          variant="secondary"
          size="sm"
          data-thread-verb="fix"
          isBusy={row.isStarting}
          onClick={row.retry}
        >
          {OUTCOME_ACTION.retry}
        </Button>
        {reply}
        {isInCode || openTranscript === null ? null : (
          <ThreadOverflowMenu
            label={OUTCOME_ACTION.failedMenu}
            isDisabled={row.isStarting}
            target={target}
          />
        )}
        {!isInCode && openTranscript === null ? (
          <ObjectActionVerb target={target} actionId="fixRun.startOver" />
        ) : null}
        {isInCode && openTranscript !== null ? (
          <Button variant="ghost" size="sm" onClick={openTranscript}>
            {NAMES.openTranscript}
          </Button>
        ) : null}
      </div>
    );
  }
  if (kind === 'applied') {
    if (onShowInDiff !== null) {
      return (
        <div className="flex min-w-0 flex-wrap items-center gap-tight">
          <Button variant="ghost" size="sm" onClick={onShowInDiff}>
            {OUTCOME_ACTION.showInDiff}
          </Button>
        </div>
      );
    }
    if (isOnDiff) {
      return null;
    }
    return entry.fix?.kind === 'fixed' ? (
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        <RowFixDiffLink sessionId={sessionId} entry={entry} commit={entry.fix.commit} />
      </div>
    ) : null;
  }
  if (thread.stage === 'resolved') {
    return null;
  }
  if (isNote) {
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        {reply}
        <Button
          variant="ghost"
          size="sm"
          isBusy={pending.pendingKeys.has(closeKey)}
          onClick={() =>
            void pending.run({
              key: closeKey,
              failureTitle: COMMENT_RESULT_COPY.closeFailed,
              task: () => useAppStore.getState().closeResolvedNote({ sessionId, threadId }),
            })
          }
        >
          {OUTCOME_ACTION.closeNote}
        </Button>
      </div>
    );
  }
  const post = (): Promise<void> =>
    postOutcomeReply({
      state: useAppStore.getState(),
      sessionId,
      threadId,
      itemId: item.id,
      revision: thread.revision,
      reply: draft.reply,
      isOnRemote: entry.remote !== null,
    });
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-tight">
      <Button
        variant="secondary"
        size="sm"
        isBusy={pending.pendingKeys.has(postKey)}
        disabled={draft.reply.trim() === '' || pending.pendingKeys.has(resolveKey)}
        onClick={() =>
          void pending.run({
            key: postKey,
            failureTitle: COMMENT_RESULT_COPY.postFailed,
            task: post,
          })
        }
      >
        {OUTCOME_ACTION.postReply}
      </Button>
      {reply}
      <Button
        variant="ghost"
        size="sm"
        isBusy={pending.pendingKeys.has(resolveKey)}
        disabled={pending.pendingKeys.has(postKey)}
        onClick={() =>
          void pending.run({
            key: resolveKey,
            failureTitle: COMMENT_RESULT_COPY.resolveFailed,
            task: () => useAppStore.getState().resolveWithoutReply({ sessionId, itemId: item.id }),
          })
        }
      >
        {OUTCOME_ACTION.resolveWithoutReply}
      </Button>
    </div>
  );
};
