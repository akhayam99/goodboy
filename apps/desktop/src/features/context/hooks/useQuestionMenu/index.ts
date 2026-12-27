import type { OpenQuestion, SessionId } from '@goodboy/types';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import type { ObjectMenuTrigger } from '../../../actions/types';

type Params = {
  readonly sessionId: SessionId;
  readonly question: OpenQuestion;
};

export const useQuestionMenu = ({ sessionId, question }: Params): ObjectMenuTrigger =>
  useObjectMenuTrigger({
    target: {
      kind: 'question',
      sessionId,
      questionId: question.id,
      askerId: question.createdByAgentId ?? null,
    },
    anchorKey: `question-card:${question.id}`,
  });
