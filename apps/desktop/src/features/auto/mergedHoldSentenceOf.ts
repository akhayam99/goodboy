import { joinWords } from '../../shared/utils/joinWords';
import type { AutoMergedHold } from '../../store/slices/auto-view/state';
import { MERGED_HOLD_WORDS } from './mergedHoldWords';

type Params = {
  readonly hold: Pick<AutoMergedHold, 'endedAs' | 'endedNumbers'>;
};

const MAX_NAMED = 3;

export const mergedHoldSentenceOf = ({ hold }: Params): string => {
  const { endedAs, endedNumbers } = hold;
  if (endedAs === 'merged') {
    return MERGED_HOLD_WORDS.merged;
  }
  const named = endedNumbers.slice(0, MAX_NAMED).map((number) => `#${number}`);
  const hidden = endedNumbers.length - named.length;
  const words = hidden > 0 ? [...named, `${hidden} more`] : named;
  if (words.length === 0) {
    return MERGED_HOLD_WORDS.closed;
  }
  return words.length === 1
    ? `Pull request ${words.join('')} is closed.`
    : `Pull requests ${joinWords({ words })} are closed.`;
};
