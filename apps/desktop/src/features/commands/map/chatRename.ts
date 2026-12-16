import type { ChatId } from '@goodboy/types';
import { CHAT_TITLE_MAX_LENGTH } from '../../workspace-chat/chatTitleLimit';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { chatSummaryOf } from './chatSummaryOf';

type RenameArgs = {
  readonly chat: ChatId;
  readonly title: string;
};

const GONE = 'That chat is gone.';

export const CHAT_RENAME: AnyVoiceCommand = commandFromStoreWrite<RenameArgs>({
  command: {
    id: 'chat.rename',
    area: 'chats',
    page: 'anywhere',
    args: { chat: { kind: 'chat' }, title: { kind: 'text' } },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'chat.rename' },
    restoredText: 'Chat name restored',
    phrases: {
      it: ['rinomina la chat in idee per il webhook', 'chiama questa chat'],
      en: ['rename the chat to webhook ideas', 'call this chat'],
      es: ['renombra el chat a ideas del webhook'],
      fr: ['renomme le chat en idées webhook'],
      de: ['benenne den Chat in Webhook-Ideen um'],
    },
    pre: ({ args, state }) => {
      const title = args.title.trim();
      if (chatSummaryOf({ state, chatId: args.chat }) === null) {
        return { reason: GONE };
      }
      if (title === '') {
        return { reason: 'Say the new name.' };
      }
      return title.length > CHAT_TITLE_MAX_LENGTH
        ? { reason: `The name is longer than ${CHAT_TITLE_MAX_LENGTH} characters.` }
        : null;
    },
    describe: ({ args, state }) =>
      `Rename the chat ${chatSummaryOf({ state, chatId: args.chat })?.title ?? ''} to ${args.title.trim()}`,
    run: async ({ args, env }) => {
      const before = chatSummaryOf({ state: env.getState(), chatId: args.chat });
      if (before === null) {
        return { isOk: false, reason: GONE };
      }
      try {
        await env.getState().renameChat({ chatId: args.chat, title: args.title.trim() });
      } catch (error) {
        return {
          isOk: false,
          reason: error instanceof Error ? error.message : 'The chat kept its name.',
        };
      }
      return {
        isOk: true,
        touched: [{ kind: 'chat', id: args.chat }],
        inverse: { args: { chat: args.chat, title: before.title } },
      };
    },
  },
});
