import type { OpenQuestion } from '@goodboy/types';
import type { HeldAnswer } from '../../../store/slices/open-questions/held/heldAnswer';

type Params = {
  readonly question: OpenQuestion;
  readonly answer: string;
};

export const heldAnswerFor = ({ question, answer }: Params): HeldAnswer => ({
  questionId: question.id,
  sessionId: question.sessionId,
  askerId: question.createdByAgentId ?? null,
  questionText: question.text,
  answer,
  ownText: '',
  ticks: [],
  heldAtMs: 1,
  phase: 'held',
});
