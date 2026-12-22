import {
  listAutoDelegations,
  listAutoTreesOfSession,
  readAutoTreeRootMountId,
  type Database,
} from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import {
  leadHeldMountIdsOf,
  type LeadHeldMounts,
} from '../../../slices/branch-cleanup/leadHeldMountIdsOf';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
  readonly isByHand: boolean;
};

export const readHeldMountIds = async ({
  db,
  sessionId,
  isByHand,
}: Params): Promise<LeadHeldMounts> => {
  const trees = await listAutoTreesOfSession({ db, sessionId });
  const facts = await Promise.all(
    trees.map(async (tree) => {
      const [delegations, rootMountId] = await Promise.all([
        listAutoDelegations({ db, treeId: tree.id }),
        readAutoTreeRootMountId({ db, rootAgentId: tree.rootAgentId }),
      ]);
      return { tree, delegations, rootMountId };
    }),
  );
  return leadHeldMountIdsOf({ trees: facts, isByHand });
};
