import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { lensPlace } from '../../../store/slices/navigation/canonicalLocation';
import { askAboutSession } from '../../session/ask/askAboutSession';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';

type AskArgs = SessionArg & {
  readonly question: string;
};

const GONE = "That session isn't available.";

export const SESSION_ASK_ABOUT: AnyVoiceCommand = commandFromStoreWrite<AskArgs>({
  command: {
    id: 'session.ask',
    area: 'sessions',
    page: 'anywhere',
    args: { session: { kind: 'session' }, question: { kind: 'text', ownWords: 'message' } },
    effect: 'send',
    risk: 'confirm',
    undo: 'none',
    verb: 'Ask',
    phrases: {
      it: ['chiedi alla sessione perché falliscono i test', 'domanda sulla sessione'],
      en: ['ask the session why the tests fail', 'ask a question about the session'],
    },
    pre: ({ args, state }) => {
      if (sessionById(state.sessions, args.session) === undefined) {
        return { reason: GONE };
      }
      return args.question.trim() === '' ? { reason: 'Say the question.' } : null;
    },
    describe: ({ args, state }) =>
      `Ask about ${sessionLabelOf({ state, sessionId: args.session })}: ${args.question.trim()}`,
    run: async ({ args, env }) => {
      const state = env.getState();
      if (sessionById(state.sessions, args.session) === undefined) {
        return { isOk: false, reason: GONE };
      }
      if (state.currentSessionId !== args.session) {
        state.navigate({ to: lensPlace({ state, sessionId: args.session, lens: null }) });
      }
      askAboutSession({
        state: env.getState(),
        sessionId: args.session,
        question: args.question.trim(),
      });
      return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
    },
  },
});
