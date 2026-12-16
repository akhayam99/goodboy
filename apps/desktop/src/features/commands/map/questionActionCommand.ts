import type { OpenQuestionId, SessionId } from '@goodboy/types';
import { QUESTION_KIND } from '../../actions/kinds/question';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { sessionLabelOf } from './sessionLabelOf';

type QuestionArgs = {
  readonly session: SessionId;
  readonly question: OpenQuestionId;
};

type Params = {
  readonly actionId: string;
  readonly verb: string;
  readonly phrases: CommandPhrases;
};

export const questionActionCommand = ({ actionId, verb, phrases }: Params): AnyVoiceCommand =>
  commandFromAction<QuestionArgs>({
    actions: QUESTION_KIND.actions,
    actionId,
    area: 'lead',
    page: 'anywhere',
    args: { session: { kind: 'session' }, question: { kind: 'question' } },
    effect: 'navigate',
    undo: 'none',
    phrases,
    target: ({ args, state }) => {
      const question = (state.sessionOpenQuestions[args.session] ?? []).find(
        (candidate) => candidate.id === args.question,
      );
      return question === undefined
        ? null
        : {
            kind: 'question',
            sessionId: args.session,
            questionId: question.id,
            askerId: question.createdByAgentId ?? null,
          };
    },
    describe: ({ args, state }) =>
      `${verb} in ${sessionLabelOf({ state, sessionId: args.session })}`,
    touched: ({ args }) => [{ kind: 'session', id: args.session }],
  });
