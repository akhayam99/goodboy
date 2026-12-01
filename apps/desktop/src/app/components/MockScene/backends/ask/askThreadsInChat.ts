import type { AskThread, Chat } from '@goodboy/types';
import type { AskBackend } from '../../../../../features/session/ask/askBackend';
import type { ChatBackend } from '../../../../../features/workspace-chat/chatBackend';

type Params = {
  readonly ask: AskBackend;
  readonly chat: ChatBackend;
};

type ThreadParams = {
  readonly thread: AskThread;
};

const chatOfThread = ({ thread }: ThreadParams): Chat => ({
  id: thread.id,
  workspaceId: thread.workspaceId,
  title: thread.title,
  provider: thread.provider,
  model: thread.model,
  effort: thread.effort,
  pinnedAt: null,
  archivedAt: null,
  lastActivityAt: thread.lastActivityAt,
  createdAt: thread.createdAt,
  updatedAt: thread.lastActivityAt,
});

export const askThreadsInChat = ({ ask, chat }: Params): AskBackend => ({
  ...ask,
  insertThread: async ({ thread }) => {
    await ask.insertThread({ thread });
    await chat.insertChat({ chat: chatOfThread({ thread }) });
  },
  setThreadModel: async ({ threadId, provider, model, effort, now }) => {
    await ask.setThreadModel({ threadId, provider, model, effort, now });
    await chat.setModel({ chatId: threadId, provider, model, effort, now });
  },
  insertMessage: async ({ message }) => {
    await ask.insertMessage({ message });
    await chat.insertMessage({ message });
  },
  finishMessage: async ({ message }) => {
    await ask.finishMessage({ message });
    await chat.finishMessage({ message });
  },
});
