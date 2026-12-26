import { pullRequestOfResult } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import { latestMergeOf } from './latestMergeOf';

type Params = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly generation: number;
};

export const openMergeNumberOf = ({ delegations, generation }: Params): number | null => {
  for (const delegation of delegations) {
    const record = pullRequestOfResult({ result: delegation.result });
    if (delegation.generation !== generation || record === null || record.number === null) {
      continue;
    }
    const { mountId, number } = record;
    const latest = latestMergeOf({ delegations, mountId, number });
    const isWaiting = latest?.merge.state === 'asked' || latest?.merge.state === 'turning_on';
    if (latest?.delegation.id === delegation.id && isWaiting) {
      return number;
    }
  }
  return null;
};
