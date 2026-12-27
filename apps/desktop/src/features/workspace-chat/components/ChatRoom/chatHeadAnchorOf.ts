import type { ChatId } from '@goodboy/types';

type Params = {
  readonly chatId: ChatId;
};

export const chatHeadAnchorOf = ({ chatId }: Params): string => `chat-head:${chatId}`;
