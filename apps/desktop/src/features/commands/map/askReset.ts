import type { SessionId } from '@goodboy/types';
import { isAskStreaming } from '../../../store/slices/ask/isAskStreaming';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { sessionLabelOf } from './sessionLabelOf';

type SessionArgs = {
  readonly session: SessionId;
};

const STREAMING = 'Ask is still answering. Wait for it or stop it first.';

export const ASK_RESET: AnyVoiceCommand = commandFromStoreWrite<SessionArgs>({
  command: {
    id: 'ask.reset',
    area: 'sessions',
    page: 'anywhere',
    args: { session: { kind: 'session', isScreenDefault: true } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['nuova conversazione in Ask', 'ricomincia la conversazione di Ask'],
      en: ['start a new Ask conversation', 'start over in Ask'],
      es: ['nueva conversación en Ask'],
      fr: ['nouvelle conversation dans Ask'],
      de: ['neues Gespräch in Ask'],
    },
    pre: ({ args, state }) =>
      isAskStreaming({ state, sessionId: args.session }) ? { reason: STREAMING } : null,
    describe: ({ args, state }) =>
      `Start a new Ask conversation about ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args, env }) => {
      const state = env.getState();
      if (isAskStreaming({ state, sessionId: args.session })) {
        return { isOk: false, reason: STREAMING };
      }
      state.newAskThread({ sessionId: args.session });
      return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
    },
  },
});
