import { MERGED_HOLD_WORDS } from '../../../auto/mergedHoldWords';
import type { AutoMergedHold } from '../../../../store/slices/auto-view/state';
import type { WaitWords } from './leadWaitWordsOf';

type Params = {
  readonly hold: AutoMergedHold;
};

export const mergedHoldWaitWords = ({ hold }: Params): WaitWords => ({
  words: hold.endedAs === 'closed' ? MERGED_HOLD_WORDS.closed : MERGED_HOLD_WORDS.merged,
  verb: MERGED_HOLD_WORDS.openLead,
});
