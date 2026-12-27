import type { OpenQuestionId, SessionId } from '@goodboy/types';
import { answerQuestion } from '../../companion/actions/answerQuestion';
import { decidePorts } from '../../companion/actions/decidePorts';
import { questionVersionOf } from '../../companion/actions/versions';
import type { AppStore } from '../../../store/store';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { decideBaseOf, outcomeOfHandler } from './decideShim';
import { SEEN_CHANGED } from './seenChanged';
import { seenTextOf } from './seenTextOf';

type AnswerArgs = {
  readonly session: SessionId;
  readonly question: OpenQuestionId;
  readonly text: string;
};

type Params = {
  readonly state: AppStore;
  readonly args: AnswerArgs;
};

const ANSWERED = 'That question was already answered.';

const openQuestionOf = ({ state, args }: Params) =>
  (state.sessionOpenQuestions[args.session] ?? []).find(
    (question) => question.id === args.question && question.status === 'open',
  );

export const LEAD_ANSWER: AnyVoiceCommand = commandFromStoreWrite<AnswerArgs>({
  command: {
    id: 'lead.answer',
    area: 'lead',
    page: 'anywhere',
    args: {
      session: { kind: 'session' },
      question: { kind: 'question' },
      text: { kind: 'text', ownWords: 'message' },
    },
    effect: 'send',
    risk: 'confirm',
    undo: 'none',
    verb: 'Answer',
    phrases: {
      it: [
        'rispondi al Lead',
        'rispondi alla domanda',
        'rispondi di sì al Lead',
        "rispondi all'agente: usa postgres",
      ],
      en: [
        'answer the lead',
        'reply to the question',
        'tell the lead yes',
        "answer the implementer's question with yes",
      ],
    },
    pre: ({ args, state }) => {
      if (openQuestionOf({ state, args }) === undefined) {
        return { reason: ANSWERED };
      }
      return args.text.trim() === '' ? { reason: 'The answer is empty.' } : null;
    },
    seen: ({ args, state }): ResolvedArgs => {
      const question = openQuestionOf({ state, args });
      return question === undefined ? {} : { version: questionVersionOf({ question }) };
    },
    describe: ({ args, state }) => {
      const question = openQuestionOf({ state, args });
      return question === undefined
        ? 'Answer the Lead'
        : `Answer "${question.text}" with: ${args.text.trim()}`;
    },
    run: async ({ args, env, seen, key }) => {
      const version = seenTextOf({ seen, name: 'version' });
      if (version === null) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      const base = decideBaseOf({ state: env.getState(), sessionId: args.session, key });
      if (base === null) {
        return { isOk: false, reason: ANSWERED };
      }
      const result = await answerQuestion({
        action: {
          ...base,
          kind: 'answerQuestion',
          questionId: args.question,
          seenVersion: version,
          text: args.text.trim(),
        },
        getStore: env.getState,
        ports: decidePorts,
      });
      return outcomeOfHandler({ result, touched: [{ kind: 'session', id: args.session }] });
    },
  },
});
