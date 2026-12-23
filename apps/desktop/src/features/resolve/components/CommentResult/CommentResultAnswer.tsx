import type { SessionId } from '@goodboy/types';
import { CommentBody } from '../../../../shared/components/CommentBody';
import { useResolveItemDraft } from '../../hooks/useResolveItemDraft';
import type { ReviewEntry } from '../ReviewFlow/useReviewEntries';
import { ReplyDraftField } from './ReplyDraftField';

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
    return <ReplyDraftField value={draft.reply} onChange={draft.setReply} />;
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
