import { AUTO_USD_EPSILON, readAutoTurnUsd, type AutoTree, type Database } from '@goodboy/db';
import type { AutoTurnEnded } from '../ports';

type Params = {
  readonly db: Database;
  readonly treeId: AutoTree['id'];
  readonly deliveryId: string;
  readonly runUsd: number | null;
};

export const recoveredTurnCostOf = async ({
  db,
  treeId,
  deliveryId,
  runUsd,
}: Params): Promise<Pick<AutoTurnEnded, 'costUsd' | 'atLeastUsd'>> => {
  const turnUsd = await readAutoTurnUsd({ db, treeId, deliveryId });
  if (turnUsd === null || turnUsd <= (runUsd ?? 0) + AUTO_USD_EPSILON) {
    return { costUsd: runUsd };
  }
  return { costUsd: null, atLeastUsd: turnUsd };
};
