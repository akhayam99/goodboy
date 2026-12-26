import { pullRequestOfResult, type ResultMergeAsk } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';

type Params = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly mountId: string;
  readonly number: number;
};

export type LatestMerge = Readonly<{ delegation: AutoDelegation; merge: ResultMergeAsk }>;

export const latestMergeOf = ({ delegations, mountId, number }: Params): LatestMerge | null =>
  delegations.reduce<LatestMerge | null>((latest, delegation) => {
    const record = pullRequestOfResult({ result: delegation.result });
    const isSame =
      delegation.state === 'settled' &&
      record?.state === 'opened' &&
      record.mountId === mountId &&
      record.number === number;
    if (!isSame || record.merge === undefined) {
      return latest;
    }
    return latest !== null && latest.delegation.createdAt > delegation.createdAt
      ? latest
      : { delegation, merge: record.merge };
  }, null);
