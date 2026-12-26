import type { PullRequestComment } from '@goodboy/core/review-source';
import type { RequestConversation } from './state';

type Params = {
  readonly conversation: Pick<RequestConversation, 'comments' | 'sent'>;
};

export const conversationCommentsOf = ({
  conversation,
}: Params): ReadonlyArray<PullRequestComment> => {
  const read = conversation.comments ?? [];
  const known = new Set(read.map((comment) => comment.id));
  return [...read, ...conversation.sent.filter((comment) => !known.has(comment.id))];
};
