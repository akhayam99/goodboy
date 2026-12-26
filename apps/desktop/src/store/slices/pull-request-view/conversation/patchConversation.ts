import { conversationOf } from './conversationOf';
import type { RequestConversation } from './state';
import type { ConversationTargetParams, SetFn } from './types';

type Params = ConversationTargetParams & {
  readonly set: SetFn;
  readonly patch: (conversation: RequestConversation) => Partial<RequestConversation>;
};

export const patchConversation = ({ set, patch, mountId, prNumber }: Params): void =>
  set((state) => {
    const current = conversationOf({ state, mountId, prNumber });
    return {
      requestConversations: {
        ...state.requestConversations,
        [mountId]: {
          ...state.requestConversations[mountId],
          [String(prNumber)]: { ...current, ...patch(current) },
        },
      },
    };
  });
