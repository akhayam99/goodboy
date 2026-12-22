import { isUserPayload } from '@goodboy/core/auto';
import { listAutoOutbox, type AutoTree, type Database } from '@goodboy/db';

type Params = {
  readonly db: Database;
  readonly tree: AutoTree;
};

export const isMergedWaivedOf = async ({ db, tree }: Params): Promise<boolean> => {
  const rows = await listAutoOutbox({ db, treeId: tree.id, kinds: ['user'] });
  return rows.some(
    (row) =>
      row.generation === tree.generation &&
      isUserPayload(row.payload) &&
      row.payload.isMergedWaived === true,
  );
};
