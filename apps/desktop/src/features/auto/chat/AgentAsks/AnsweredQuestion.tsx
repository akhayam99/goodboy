import type { OpenQuestionId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { DecisionLine } from '../../../decisions/decisionSurfaces';

type Props = {
  readonly sessionId: SessionId;
  readonly questionId: OpenQuestionId;
};

export const AnsweredQuestion = ({ sessionId, questionId }: Props) => {
  const question = useAppStore((state) =>
    state.sessionAnsweredQuestions[sessionId]?.find((candidate) => candidate.id === questionId),
  );
  if (question?.userAnswer == null) {
    return null;
  }
  const isYours = question.answerSource !== 'agent';
  return (
    <DecisionLine
      id={`question:${questionId}`}
      kind="done"
      text={question.text}
      answer={isYours ? question.userAnswer : 'An agent answered it'}
      look="row"
    />
  );
};
