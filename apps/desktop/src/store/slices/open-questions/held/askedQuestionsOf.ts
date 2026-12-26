import type { OpenQuestion, SessionId } from '@goodboy/types';
import type { AppState } from '../../../types';

export type AskedState = Partial<Pick<AppState, 'sessionOpenQuestions' | 'heldAnswers'>>;

type Params = {
  readonly state: AskedState;
  readonly sessionId: SessionId;
};

type StateParams = {
  readonly state: AskedState;
};

const NO_QUESTIONS: ReadonlyArray<OpenQuestion> = [];

export const askedQuestionsOf = ({ state, sessionId }: Params): ReadonlyArray<OpenQuestion> => {
  const questions = state.sessionOpenQuestions?.[sessionId] ?? NO_QUESTIONS;
  if (questions.length === 0) {
    return questions;
  }
  const held = state.heldAnswers ?? [];
  return held.some((entry) => entry.sessionId === sessionId)
    ? questions.filter((question) => !held.some((entry) => entry.questionId === question.id))
    : questions;
};

export const askedQuestionsBySession = ({
  state,
}: StateParams): Readonly<Record<SessionId, ReadonlyArray<OpenQuestion>>> => {
  const held = state.heldAnswers ?? [];
  return held.length === 0
    ? (state.sessionOpenQuestions ?? {})
    : {
        ...state.sessionOpenQuestions,
        ...Object.fromEntries(
          held.map(({ sessionId }) => [sessionId, askedQuestionsOf({ state, sessionId })]),
        ),
      };
};
