import type { MountId } from '@goodboy/types';
import {
  EMPTY_CONVERSATION,
  type RequestConversation,
  type RequestConversationState,
} from './state';

type Params = {
  readonly state: RequestConversationState;
  readonly mountId: MountId | null;
  readonly prNumber: number | null;
};

export const conversationOf = ({ state, mountId, prNumber }: Params): RequestConversation =>
  mountId === null || prNumber === null
    ? EMPTY_CONVERSATION
    : (state.requestConversations[mountId]?.[String(prNumber)] ?? EMPTY_CONVERSATION);
