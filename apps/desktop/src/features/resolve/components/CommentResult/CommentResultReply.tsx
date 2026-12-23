import { useMemo, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { CommentComposer } from '../../../../shared/components/CommentComposer';
import { COMMENT_RESULT_COPY, OUTCOME_ACTION } from '../../commentOutcomeCopy';
import { useResolveAgain } from '../../hooks/useResolveAgain';
import { useResolveItemDraft } from '../../hooks/useResolveItemDraft';
import { ReadyFixFirst } from '../ReviewFlow/ReadyFixFirst';
import type { ReviewEntry } from '../ReviewFlow/useReviewEntries';

type Props = {
  readonly sessionId: SessionId;
  readonly entry: ReviewEntry;
  readonly entries: ReadonlyArray<ReviewEntry>;
  readonly blockerItemId: string | null;
  readonly onClose: () => void;
};

export const CommentResultReply = ({
  sessionId,
  entry,
  entries,
  blockerItemId,
  onClose,
}: Props) => {
  const { threadId } = entry;
  const rows = useMemo(() => entries.map((candidate) => candidate.row), [entries]);
  const resolveAgain = useResolveAgain({ sessionId, rows });
  const draft = useResolveItemDraft({ sessionId, threadId, proposal: entry.row.proposal });
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const blockerThreadId =
    entries.find((candidate) => candidate.row.item.id === blockerItemId)?.threadId ?? null;

  if (blockerItemId !== null && (blockerThreadId === null || blockerThreadId === threadId)) {
    return (
      <p role="status" className="text-meta text-muted-foreground">
        {COMMENT_RESULT_COPY.replyAfterFix}
      </p>
    );
  }
  if (blockerThreadId !== null) {
    return <ReadyFixFirst sessionId={sessionId} threadId={blockerThreadId} />;
  }

  const send = async (): Promise<void> => {
    setIsSending(true);
    setError(null);
    const outcome = await resolveAgain({ threadId, instruction: draft.instruction.trim() });
    setIsSending(false);
    if (outcome === 'missing') {
      setError(COMMENT_RESULT_COPY.noReply);
      return;
    }
    if (outcome === 'failed') {
      return;
    }
    draft.setInstruction('');
    onClose();
  };
  const cancel = (): void => {
    draft.setInstruction('');
    onClose();
  };

  return (
    <CommentComposer
      label={OUTCOME_ACTION.replyField}
      placeholder={OUTCOME_ACTION.replyPlaceholder}
      submitLabel={OUTCOME_ACTION.sendReply}
      cancelLabel={OUTCOME_ACTION.cancel}
      value={draft.instruction}
      onChange={draft.setInstruction}
      onSubmit={send}
      onCancel={cancel}
      isBusy={isSending}
      error={error}
    />
  );
};
