import type { SessionId } from '@goodboy/types';
import { CommentBody } from '../../../../shared/components/CommentBody';
import { PromptField } from '../../../../shared/components/PromptField';
import { OUTCOME_ACTION } from '../../commentOutcomeCopy';
import { useResolveItemDraft } from '../../hooks/useResolveItemDraft';
import type { ReviewEntry } from '../ReviewFlow/useReviewEntries';

type Props = {
  readonly sessionId: SessionId;
  readonly entry: ReviewEntry;
  readonly isEditable: boolean;
};

export const CommentResultAnswer = ({ sessionId, entry, isEditable }: Props) => {
  const draft = useResolveItemDraft({
    sessionId,
    threadId: entry.threadId,
    proposal: entry.row.proposal,
  });
  if (isEditable) {
    return (
      <PromptField
        kind="document"
        label={OUTCOME_ACTION.reply}
        value={draft.reply}
        minRows={2}
        maxRows={6}
        onChange={draft.setReply}
      />
    );
  }
  const answer = entry.row.thread.replyDraft ?? '';
  if (answer.trim() === '') {
    return null;
  }
  return (
    <div data-comment-answer="" className="min-w-0">
      <CommentBody body={answer} sessionId={sessionId} />
    </div>
  );
};
