import type { Answer } from '../commands/answer';
import { formatAge } from '../../shared/utils/time/formatAge';

type Params = {
  readonly answer: Answer;
  readonly now: number;
};

const STALE_ANSWER_MS = 2 * 60_000;

export const asOfTextOf = ({ answer, now }: Params): string | null =>
  now - answer.asOf < STALE_ANSWER_MS ? null : `As of ${formatAge({ from: answer.asOf, now })}`;
