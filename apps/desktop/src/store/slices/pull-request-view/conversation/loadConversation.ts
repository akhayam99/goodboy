import type { PullRequestComment } from '@goodboy/core/review-source';
import { formatError } from '@goodboy/ui';
import { conversationKeyOf } from './conversationKeyOf';
import { conversationPortOf } from './conversationPortOf';
import { patchConversation } from './patchConversation';
import type { ConversationTargetParams, GetFn, SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type StillSentParams = {
  readonly sent: ReadonlyArray<PullRequestComment>;
  readonly comments: ReadonlyArray<PullRequestComment>;
};

const stillSentOf = ({ sent, comments }: StillSentParams): ReadonlyArray<PullRequestComment> => {
  const known = new Set(comments.map((comment) => comment.id));
  return sent.filter((comment) => !known.has(comment.id));
};

const latest = new Map<string, number>();

export const loadConversation =
  ({ set, get }: Params) =>
  async ({ sessionId, mountId, prNumber }: ConversationTargetParams): Promise<void> => {
    const target = { sessionId, mountId, prNumber };
    const key = conversationKeyOf(target);
    const request = (latest.get(key) ?? 0) + 1;
    latest.set(key, request);
    patchConversation({ set, ...target, patch: () => ({ isLoading: true }) });
    try {
      const comments = await conversationPortOf({ get, ...target }).listComments();
      if (latest.get(key) !== request) {
        return;
      }
      patchConversation({
        set,
        ...target,
        patch: ({ sent }) => ({
          comments,
          sent: stillSentOf({ sent, comments }),
          isLoading: false,
          error: null,
        }),
      });
    } catch (error) {
      if (latest.get(key) !== request) {
        return;
      }
      patchConversation({
        set,
        ...target,
        patch: () => ({ isLoading: false, error: formatError(error) }),
      });
    }
  };
