import { SESSION_TITLE_MAX_LENGTH } from '@goodboy/types';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';

type RenameArgs = SessionArg & {
  readonly title: string;
};

export const SESSION_RENAME: AnyVoiceCommand = commandFromStoreWrite<RenameArgs>({
  command: {
    id: 'session.rename',
    area: 'sessions',
    page: 'anywhere',
    args: { session: { kind: 'session' }, title: { kind: 'text' } },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'session.rename' },
    restoredText: 'Session name restored',
    phrases: {
      it: ['rinomina la sessione in arrotondamento export', 'chiama la sessione'],
      en: ['rename the session to export rounding', 'call this session'],
    },
    pre: ({ args, state }) => {
      const title = args.title.trim();
      if (sessionById(state.sessions, args.session) === undefined) {
        return { reason: "That session isn't available." };
      }
      if (title === '') {
        return { reason: 'Say the new title.' };
      }
      return title.length > SESSION_TITLE_MAX_LENGTH
        ? { reason: `The title is longer than ${SESSION_TITLE_MAX_LENGTH} characters.` }
        : null;
    },
    describe: ({ args, state }) =>
      `Rename ${sessionLabelOf({ state, sessionId: args.session })} to ${args.title.trim()}`,
    run: async ({ args, env }) => {
      const state = env.getState();
      const previous = sessionById(state.sessions, args.session)?.goal;
      if (previous === undefined) {
        return { isOk: false, reason: "That session isn't available." };
      }
      await state.renameTask(args.session, args.title.trim());
      return {
        isOk: true,
        touched: [{ kind: 'session', id: args.session }],
        inverse: { args: { session: args.session, title: previous } },
      };
    },
  },
});
