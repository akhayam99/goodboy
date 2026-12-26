import type { MountId, SessionId } from '@goodboy/types';
import type { ConversationDraft } from './state';

export type { GetFn, SetFn } from '../../../slice-types';

export type ConversationTargetParams = Readonly<{
  sessionId: SessionId;
  mountId: MountId;
  prNumber: number;
}>;

export type SetConversationDraftParams = ConversationTargetParams &
  Readonly<{
    draft: ConversationDraft;
  }>;

export type RequestConversationActions = {
  loadConversation(params: ConversationTargetParams): Promise<void>;
  setConversationDraft(params: SetConversationDraftParams): void;
  sendConversationComment(params: ConversationTargetParams): Promise<void>;
};
