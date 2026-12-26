import type { ResultMergeAsk } from '@goodboy/core/auto';
import type { AutoMergeNow } from '@goodboy/core/review-source';

type Params = {
  readonly merge: ResultMergeAsk;
  readonly now: AutoMergeNow;
};

export const isTurnedOnLater = ({ merge, now }: Params): boolean =>
  merge.enabledAt !== undefined && now.enabledAt !== null && merge.enabledAt !== now.enabledAt;
