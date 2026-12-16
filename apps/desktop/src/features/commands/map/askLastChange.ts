import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { lastChangeAnswerOf } from '../answers/lastChangeAnswerOf';
import { answerOf } from '../answers/answerOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { askCommand } from './askCommand';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';

export const ASK_LAST_CHANGE: AnyVoiceCommand = askCommand<SessionArg>({
  id: 'ask.lastChange',
  args: { session: { kind: 'session', isScreenDefault: true } },
  phrases: {
    it: ['cosa è cambiato', "qual è l'ultima modifica"],
    en: ['what changed', 'what was the last change'],
  },
  describe: ({ args, state }) =>
    `Last change in ${sessionLabelOf({ state, sessionId: args.session })}`,
  answer: ({ args, state, now }) => {
    const session = sessionById(state.sessions, args.session);
    return session === undefined
      ? answerOf({ headline: 'That session is no longer here', now })
      : lastChangeAnswerOf({ state, session, now });
  },
});
