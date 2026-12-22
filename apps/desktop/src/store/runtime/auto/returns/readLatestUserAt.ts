import { listAutoOutbox, type Database } from '@goodboy/db';
import type { AutoTreeId } from '@goodboy/types';

type Params = {
  readonly db: Database;
  readonly treeId: AutoTreeId;
  readonly generation: number;
};

export const readLatestUserAt = async ({ db, treeId, generation }: Params): Promise<number> => {
  const rows = await listAutoOutbox({
    db,
    treeId,
    kinds: ['user'],
    states: ['pending', 'claimed', 'accepted'],
  });
  return rows.reduce(
    (latest, row) => (row.generation === generation ? Math.max(latest, row.createdAt) : latest),
    0,
  );
};
