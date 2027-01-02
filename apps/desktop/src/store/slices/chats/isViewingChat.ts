import type { ChatId } from '@goodboy/types';
import { openChatIdOf } from './openChatIdOf';

type Params = Parameters<typeof openChatIdOf>[0] & {
  readonly chatId: ChatId;
};

export const isViewingChat = ({ state, chatId }: Params): boolean =>
  openChatIdOf({ state }) === chatId;
