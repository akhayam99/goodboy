import type { AutoDelegation, Database } from '@goodboy/db';
import type { AutoTreeId } from '@goodboy/types';
import { queuedToStartOf } from './queuedToStartOf';
import { readFreeSlots } from './readFreeSlots';
import { readLiveDelegationIds } from './readLiveDelegationIds';
import { startingToLaunchOf } from './startingToLaunchOf';

type Params = {
  readonly db: Database;
  readonly treeId: AutoTreeId;
  readonly open: ReadonlyArray<AutoDelegation>;
};

export type NextToStart = Readonly<{
  starting: ReadonlyArray<AutoDelegation>;
  queued: ReadonlyArray<AutoDelegation>;
}>;

export const readNextToStart = async ({ db, treeId, open }: Params): Promise<NextToStart> => {
  const liveIds = await readLiveDelegationIds({ db, treeId });
  return {
    starting: startingToLaunchOf({ open, liveIds }),
    queued: queuedToStartOf({ open, free: await readFreeSlots({ db, treeId }), liveIds }),
  };
};
