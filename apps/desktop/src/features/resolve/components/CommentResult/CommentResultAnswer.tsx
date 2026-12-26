import type { SessionId } from '@goodboy/types';
import { CommentBody } from '../../../../shared/components/CommentBody';
import { Person } from '../../../../shared/components/Person';
import { useAppStore } from '../../../../store';
import { COMMENT_RESULT_COPY } from '../../commentOutcomeCopy';
import { useResolveItemDraft } from '../../hooks/useResolveItemDraft';
import type { ReviewEntry } from '../ReviewFlow/useReviewEntries';
import { ReplyDraftField } from './ReplyDraftField';

type Props = {
  readonly sessionId: SessionId;
  readonly entry: ReviewEntry;
  readonly isEditable: boolean;
  readonly isPlain: boolean;
};

export const CommentResultAnswer = ({ sessionId, entry, isEditable, isPlain }: Props) => {
  const draft = useResolveItemDraft({
    sessionId,
    threadId: entry.threadId,
    proposal: entry.row.proposal,
  });
  const agentId = entry.row.attempt?.agentId ?? null;
  const agentName = useAppStore(
    (s) => (s.sessionPhaseRuns[sessionId] ?? []).find((agent) => agent.id === agentId)?.name,
  );
  if (isEditable) {
    return <ReplyDraftField value={draft.reply} onChange={draft.setReply} />;
  }
  const answer = entry.row.thread.replyDraft ?? '';
  if (answer.trim() === '') {
    return null;
  }
  if (isPlain) {
    return (
      <div data-comment-answer="" className="min-w-0 [&_p]:text-muted-foreground">
        <CommentBody body={answer} sessionId={sessionId} />
      </div>
    );
  }
  return (
    <div
      data-comment-answer=""
      className="flex min-w-0 flex-col gap-1 border-l border-border-soft pl-3"
    >
      <Person login={agentName ?? COMMENT_RESULT_COPY.agent} avatarUrl={null} size="xs" isBot />
      <CommentBody body={answer} sessionId={sessionId} />
    </div>
  );
};
