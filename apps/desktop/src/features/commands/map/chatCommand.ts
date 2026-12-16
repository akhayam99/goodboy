import type { ChatId, ChatSummary } from '@goodboy/types';
import type { ActionEnv } from '../../actions/types';
import type { AppStore } from '../../../store/store';
import type { Blocked } from '../blocked';
import type { CommandEffect } from '../commandEffect';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandRisk } from '../commandRisk';
import type { CommandUndo } from '../commandUndo';
import type { StepOutcome } from '../stepOutcome';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { chatSummaryOf } from './chatSummaryOf';

type ChatArg = {
  readonly chat: ChatId;
};

type ChatParams = {
  readonly chat: ChatSummary;
  readonly state: AppStore;
};

type WriteParams = {
  readonly chat: ChatSummary;
  readonly env: ActionEnv;
};

type Params = {
  readonly id: string;
  readonly verb: string;
  readonly effect: CommandEffect;
  readonly risk: CommandRisk;
  readonly undo: CommandUndo;
  readonly phrases: CommandPhrases;
  readonly restoredText?: string;
  readonly refuse: (params: ChatParams) => string | null;
  readonly write: (params: WriteParams) => Promise<void>;
  readonly hasInverse?: boolean;
};

const GONE = 'That chat is gone.';

type OutcomeParams = {
  readonly chatId: ChatId;
  readonly hasInverse: boolean;
};

const doneOf = ({ chatId, hasInverse }: OutcomeParams): StepOutcome => ({
  isOk: true,
  touched: [{ kind: 'chat', id: chatId }],
  ...(hasInverse ? { inverse: { args: { chat: chatId } } } : {}),
});

export const chatCommand = ({
  id,
  verb,
  effect,
  risk,
  undo,
  phrases,
  restoredText,
  refuse,
  write,
  hasInverse = false,
}: Params): AnyVoiceCommand =>
  commandFromStoreWrite<ChatArg>({
    command: {
      id,
      area: 'chats',
      page: 'anywhere',
      args: { chat: { kind: 'chat' } },
      effect,
      risk,
      undo,
      verb,
      phrases,
      ...(restoredText === undefined ? {} : { restoredText }),
      pre: ({ args, state }): Blocked | null => {
        const chat = chatSummaryOf({ state, chatId: args.chat });
        if (chat === null) {
          return { reason: GONE };
        }
        const reason = refuse({ chat, state });
        return reason === null ? null : { reason };
      },
      describe: ({ args, state }) =>
        `${verb} the chat ${chatSummaryOf({ state, chatId: args.chat })?.title ?? ''}`.trim(),
      run: async ({ args, env }) => {
        const state = env.getState();
        const chat = chatSummaryOf({ state, chatId: args.chat });
        if (chat === null) {
          return { isOk: false, reason: GONE };
        }
        const reason = refuse({ chat, state });
        if (reason !== null) {
          return { isOk: false, reason };
        }
        try {
          await write({ chat, env });
        } catch (error) {
          return {
            isOk: false,
            reason: error instanceof Error ? error.message : 'The chat did not change.',
          };
        }
        return doneOf({ chatId: chat.id, hasInverse });
      },
    },
  });
