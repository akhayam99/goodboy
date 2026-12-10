import { findSummaryOf } from '../../shared/utils/findSummaryOf';
import type { FindOutcome } from './hooks/useFindInPage';

type Params = {
  readonly outcome: FindOutcome;
  readonly count: number;
  readonly index: number | null;
};

const FOUND_WITHOUT_COUNT = 'Found';

const WORDS = {
  idle: '',
  missing: 'No match',
  failed: "Couldn't search this page",
} as const satisfies Record<Exclude<FindOutcome, 'found'>, string>;

export const findOutcomeText = ({ outcome, count, index }: Params): string => {
  if (outcome !== 'found') {
    return WORDS[outcome];
  }
  if (count === 0) {
    return FOUND_WITHOUT_COUNT;
  }
  return findSummaryOf({ count, index: index ?? -1 });
};
