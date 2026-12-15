import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type AnswerArgs = {
  readonly session: SessionId;
  readonly text: string;
};

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

const NO_QUESTION = 'The Lead has no open question.';

const MANY = 'The Lead has several open questions. Answer them on the page.';

const openQuestionsOf = ({ state, sessionId }: Params) =>
  (state.sessionOpenQuestions[sessionId] ?? []).filter((question) => question.status === 'open');

export const LEAD_ANSWER: AnyVoiceCommand = commandFromStoreWrite<AnswerArgs>({
  command: {
    id: 'lead.answer',
    area: 'lead',
    page: 'anywhere',
    args: { session: { kind: 'session' }, text: { kind: 'text' } },
    effect: 'send',
    risk: 'confirm',
    undo: 'none',
    verb: 'Answer',
    phrases: {
      it: ['rispondi al Lead', 'rispondi alla domanda'],
      en: ['answer the lead', 'reply to the question'],
    },
    pre: ({ args, state }) => {
      const open = openQuestionsOf({ state, sessionId: args.session });
      if (open.length === 0) {
        return { reason: NO_QUESTION };
      }
      return open.length > 1 ? { reason: MANY } : null;
    },
    describe: ({ args, state }) => {
      const question = openQuestionsOf({ state, sessionId: args.session })[0];
      return question === undefined
        ? 'Answer the Lead'
        : `Answer "${question.text}" with: ${args.text.trim()}`;
    },
    run: async ({ args, env }) => {
      const state = env.getState();
      const open = openQuestionsOf({ state, sessionId: args.session });
      const question = open[0];
      if (question === undefined || open.length > 1) {
        return { isOk: false, reason: open.length > 1 ? MANY : NO_QUESTION };
      }
      await state.answerOpenQuestions(
        args.session,
        [{ id: question.id, text: question.text, answer: args.text.trim() }],
        question.createdByAgentId ?? null,
      );
      return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
    },
  },
});
