import { brandId, type ChatId, type ChatSummary } from '@goodboy/types';
import type { WorldBuilder, WorldParams } from './caseWorld';
import { workCaseWorld } from './workCaseWorld';
import { workDayAt } from './workDayAt';

type ChatParams = {
  readonly fx: WorldParams['fx'];
  readonly id: string;
  readonly title: string;
  readonly day: number;
  readonly isPinned: boolean;
};

const chatOf = ({ fx, id, title, day, isPinned }: ChatParams): ChatSummary => ({
  id: brandId<ChatId>({ value: id }),
  workspaceId: fx.workspace.id,
  title,
  provider: 'anthropic',
  model: 'default',
  effort: null,
  pinnedAt: isPinned ? workDayAt({ day }) : null,
  archivedAt: null,
  lastActivityAt: workDayAt({ day }),
  createdAt: workDayAt({ day }),
  updatedAt: workDayAt({ day }),
  preview: null,
  modelsUsed: [],
  messageCount: 4,
});

export const workChats: WorldBuilder = ({ fx, commandId }) => {
  if (!commandId.startsWith('chat.')) {
    return null;
  }
  const open = chatOf({
    fx,
    id: 'chat-rounding',
    title: 'Rounding drift questions',
    day: 15,
    isPinned: commandId === 'chat.unpin',
  });
  const other = chatOf({
    fx,
    id: 'chat-relay',
    title: 'Relay backoff ideas',
    day: 12,
    isPinned: false,
  });
  return workCaseWorld({
    state: {
      appStudio: { kind: 'chat', chatId: open.id },
      chatsByWorkspace: { [fx.workspace.id]: [open, other] },
      unreadChatIds: commandId === 'chat.markRead' ? [open.id] : [],
    },
  });
};
