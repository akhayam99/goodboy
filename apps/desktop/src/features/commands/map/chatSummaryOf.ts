import type { ChatId, ChatSummary } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly chatId: ChatId;
};

export const chatSummaryOf = ({ state, chatId }: Params): ChatSummary | null =>
  Object.values(state.chatsByWorkspace)
    .flat()
    .find((chat) => chat.id === chatId) ?? null;
