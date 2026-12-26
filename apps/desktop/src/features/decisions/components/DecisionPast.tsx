import type { RecalledDecision } from '../decisionDesk';
import { DecisionLine } from './DecisionLine';

type Props = {
  readonly id: string;
  readonly recalled: RecalledDecision;
};

export const DecisionPast = ({ id, recalled }: Props) => {
  const { told, answer } = recalled;
  return answer === null ? (
    <DecisionLine id={id} kind="gone" text={told.question} note="not asked any more" />
  ) : (
    <DecisionLine
      id={id}
      kind={answer.isNo ? 'declined' : 'done'}
      text={told.question}
      answer={answer.text}
    />
  );
};
