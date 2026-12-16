import type { SessionId } from '@goodboy/types';
import { budgetAnswerOf } from '../answers/budgetAnswerOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { askCommand } from './askCommand';
import { sessionLabelOf } from './sessionLabelOf';

type Args = {
  readonly session?: SessionId;
};

export const ASK_BUDGET: AnyVoiceCommand = askCommand<Args>({
  id: 'ask.budget',
  args: { session: { kind: 'session', isOptional: true, isScreenDefault: true } },
  phrases: {
    it: ['quanto ho speso', 'quanto budget resta'],
    en: ['how much did I spend', 'how much budget is left'],
  },
  describe: ({ args, state }) =>
    args.session === undefined
      ? 'Spend on open sessions'
      : `Spend of ${sessionLabelOf({ state, sessionId: args.session })}`,
  answer: ({ args, state, now }) => budgetAnswerOf({ state, sessionId: args.session ?? null, now }),
});
