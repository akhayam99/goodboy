import type { OpenQuestion, SessionId } from '@goodboy/types';
import { answerDraft } from '../../../../features/context/answerDraft';
import type { SliceDeps } from '../../../slice-types';

export type HoldStagedAnswersParams = {
  readonly sessionId: SessionId;
  readonly question: OpenQuestion;
};

export const holdStagedAnswers = ({ get }: Pick<SliceDeps, 'get'>) => {
  return ({ sessionId, question }: HoldStagedAnswersParams): void => {
    answerDraft.unstage({ questionId: question.id });
    const staged = (get().sessionOpenQuestions[sessionId] ?? []).filter(
      (sibling) =>
        (sibling.createdByAgentId ?? null) === (question.createdByAgentId ?? null) &&
        answerDraft.isStaged({ questionId: sibling.id }),
    );
    for (const { id: questionId } of staged) {
      answerDraft.unstage({ questionId });
    }
    for (const sibling of staged) {
      get().holdAnswer({ sessionId, question: sibling });
    }
  };
};
