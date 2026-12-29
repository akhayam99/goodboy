import type { DecisionAnswer } from '../decisionDesk';
import { DecisionLine } from './DecisionLine';

type Props = {
  readonly id: string;
  readonly question: string;
  readonly answer: DecisionAnswer;
};

export const DecisionPast = ({ id, question, answer }: Props) => (
  <DecisionLine
    id={id}
    kind={answer.isNo ? 'declined' : 'done'}
    text={question}
    answer={answer.text}
  />
);
