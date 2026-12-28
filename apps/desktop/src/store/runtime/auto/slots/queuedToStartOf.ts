import type { AutoDelegation } from '@goodboy/db';
import { launchingIds } from './launchingIds';
import { queuedStartableOf } from './queuedStartableOf';

type Params = {
  readonly open: ReadonlyArray<AutoDelegation>;
  readonly free: number;
  readonly liveIds: ReadonlySet<string>;
};

export const queuedToStartOf = ({ open, free, liveIds }: Params): ReadonlyArray<AutoDelegation> => {
  const claiming = open.filter(
    (delegation) => delegation.state === 'accepted' && launchingIds.has(delegation.id),
  ).length;
  return queuedStartableOf({ open, liveIds, launching: launchingIds }).slice(
    0,
    Math.max(0, free - claiming),
  );
};
