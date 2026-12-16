import type { Answer } from '../commands/answer';
import { asOfWordOf } from '../commands/answers/asOfWordOf';

type Params = {
  readonly answer: Answer;
  readonly now: number;
};

export const asOfTextOf = ({ answer, now }: Params): string | null =>
  asOfWordOf({ at: answer.asOf, now });
