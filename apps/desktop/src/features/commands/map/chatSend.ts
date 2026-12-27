import type { ChatId, WorkspaceId } from '@goodboy/types';
import { defaultRoutingOfWorkspace } from '../../workspace-chat/defaultRoutingOfWorkspace';
import type { StepOutcome } from '../stepOutcome';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { chatSummaryOf } from './chatSummaryOf';

type SendArgs = {
  readonly text: string;
  readonly chat?: ChatId;
  readonly workspace?: WorkspaceId;
};

const NOT_SENT = 'The message was not sent.';

const NO_WORKSPACE = 'Open a workspace first.';

type SentParams = {
  readonly chatId: ChatId;
};

const sentTo = ({ chatId }: SentParams): StepOutcome => ({
  isOk: true,
  touched: [{ kind: 'chat', id: chatId }],
});

export const CHAT_SEND: AnyVoiceCommand = commandFromStoreWrite<SendArgs>({
  command: {
    id: 'chat.send',
    area: 'chats',
    page: 'anywhere',
    args: {
      text: { kind: 'text', ownWords: 'message' },
      chat: { kind: 'chat', isOptional: true },
      workspace: { kind: 'workspace', isOptional: true, isScreenDefault: true },
    },
    effect: 'send',
    risk: 'confirm',
    undo: 'none',
    verb: 'Send',
    phrases: {
      it: ['chiedi in chat: perché falliscono i test', 'scrivi nella chat del webhook'],
      en: ['ask in chat: why do the tests fail', 'write in the webhook chat'],
    },
    pre: ({ args, state }) => {
      if (args.text.trim() === '') {
        return { reason: 'Say what to ask.' };
      }
      if (args.chat !== undefined) {
        return chatSummaryOf({ state, chatId: args.chat }) === null
          ? { reason: "That chat isn't available." }
          : null;
      }
      return args.workspace === undefined ? { reason: NO_WORKSPACE } : null;
    },
    describe: ({ args, state }) => {
      const title =
        args.chat === undefined ? null : chatSummaryOf({ state, chatId: args.chat })?.title;
      return title === null || title === undefined
        ? `Ask in a new chat: ${args.text.trim()}`
        : `Send to ${title}: ${args.text.trim()}`;
    },
    run: async ({ args, env }) => {
      const content = args.text.trim();
      const state = env.getState();
      if (args.chat !== undefined) {
        const isSent = await state
          .submitChatMessage({ chatId: args.chat, content, attachments: [] })
          .catch(() => false);
        return isSent ? sentTo({ chatId: args.chat }) : { isOk: false, reason: NOT_SENT };
      }
      const workspaceId = args.workspace;
      if (workspaceId === undefined) {
        return { isOk: false, reason: NO_WORKSPACE };
      }
      try {
        const { provider, model, effort } = await defaultRoutingOfWorkspace({ state, workspaceId });
        const chatId = await state.createChat({ workspaceId, provider, model });
        if (effort !== null) {
          await env.getState().setChatModel({ chatId, provider, model, effort });
        }
        const isSent = await env.getState().submitChatMessage({ chatId, content, attachments: [] });
        return isSent ? sentTo({ chatId }) : { isOk: false, reason: NOT_SENT };
      } catch {
        return { isOk: false, reason: NOT_SENT };
      }
    },
  },
});
