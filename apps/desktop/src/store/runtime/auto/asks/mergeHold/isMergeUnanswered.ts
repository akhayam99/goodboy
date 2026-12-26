import type { ResultMergeAsk } from '@goodboy/core/auto';

type Params = {
  readonly merge: ResultMergeAsk;
};

export const isMergeUnanswered = ({ merge }: Params): boolean =>
  merge.state === 'asked' || merge.state === 'turning_on' || merge.state === 'turning_off';
