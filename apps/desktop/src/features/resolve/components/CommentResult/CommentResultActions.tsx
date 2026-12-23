import { Button } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { FixRunActionTarget } from '../../../actions/types';
import type { CommentRowResultKind } from '../../commentRowResultOf';
import { OUTCOME_ACTION, applyFixesLabel } from '../../commentOutcomeCopy';
import { useResolveItemDraft } from '../../hooks/useResolveItemDraft';
import { postOutcomeReply } from '../../postOutcomeReply';
import { useOutcomeRun } from '../FixCommentsDrawer/useOutcomeRun';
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
  onShowInDiff,
}: Props) => {
  const openDrawer = useAppStore((s) => s.openDrawer);
  const { isBusy, error, run } = useOutcomeRun();
  const { item, thread } = entry.row;
  const { threadId } = entry;
  const draft = useResolveItemDraft({ sessionId, threadId, proposal: entry.row.proposal });
  const isNote = thread.originKind === 'diff_comment';
  const agentId = entry.row.attempt?.agentId ?? null;
  const reply = (
    <Button
      variant="ghost"
      size="sm"
      aria-expanded={isReplyOpen}
      disabled={row.isApplying || row.isDiscarding || row.isStarting || isBusy}
      onClick={onToggleReply}
    >
      {OUTCOME_ACTION.reply}
    </Button>
  );
  const failure =
    error === null ? null : (
      <p role="alert" className="basis-full text-meta text-danger">
        {error}
      </p>
    );

  if (kind === 'fixReady' || kind === 'notApplied') {
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        <Button
          variant="secondary"
          size="sm"
          isBusy={row.isApplying}
          disabled={row.isDiscarding}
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
      </div>
    );
  }
  if (kind === 'failed') {
    const target: FixRunActionTarget = {
      kind: 'fixRun',
      facts: {
        stop: null,
        transcriptNote: null,
        onOpenTranscript:
          agentId === null
            ? null
            : () => openDrawer({ kind: 'transcript', sessionId, payload: { agentId } }),
        startOverNote: OUTCOME_ACTION.startOverNote,
        onStartOver: row.fix,
      },
    };
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        <Button variant="secondary" size="sm" isBusy={row.isStarting} onClick={row.retry}>
          {OUTCOME_ACTION.retry}
        </Button>
        {reply}
        <ThreadOverflowMenu
          label={OUTCOME_ACTION.failedMenu}
          isDisabled={row.isStarting}
          target={target}
        />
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
          isBusy={isBusy}
          onClick={() =>
            void run(() => useAppStore.getState().closeResolvedNote({ sessionId, threadId }))
          }
        >
          {OUTCOME_ACTION.closeNote}
        </Button>
        {failure}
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
        isBusy={isBusy}
        disabled={draft.reply.trim() === ''}
        onClick={() => void run(post)}
      >
        {OUTCOME_ACTION.postReply}
      </Button>
      {reply}
      <Button
        variant="ghost"
        size="sm"
        disabled={isBusy}
        onClick={() =>
          void run(() => useAppStore.getState().resolveWithoutReply({ sessionId, itemId: item.id }))
        }
      >
        {OUTCOME_ACTION.resolveWithoutReply}
      </Button>
      {failure}
    </div>
  );
};
