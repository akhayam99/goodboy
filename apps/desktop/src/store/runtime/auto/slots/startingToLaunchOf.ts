import type { AutoDelegation } from '@goodboy/db';
import { launchingIds } from './launchingIds';

type Params = {
  readonly open: ReadonlyArray<AutoDelegation>;
  readonly liveIds: ReadonlySet<string>;
};

export const startingToLaunchOf = ({ open, liveIds }: Params): ReadonlyArray<AutoDelegation> =>
  open.filter(
    (delegation) =>
      delegation.state === 'starting' &&
      liveIds.has(delegation.id) &&
      !launchingIds.has(delegation.id),
  );
