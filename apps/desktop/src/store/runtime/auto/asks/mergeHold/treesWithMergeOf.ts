import { getAutoTree, type AutoTree, type Database } from '@goodboy/db';
import { brandId, type AutoTreeId } from '@goodboy/types';

type TreeRow = {
  readonly tree_id: string;
};

type Params = {
  readonly db: Database;
};

export const treesWithMergeOf = async ({ db }: Params): Promise<ReadonlyArray<AutoTree>> => {
  const rows = await db.select<TreeRow>(
    `SELECT DISTINCT tree_id FROM auto_delegations
     WHERE state = 'settled' AND result_json IS NOT NULL
       AND json_extract(result_json, '$.verified.pullRequest.merge.state')
         IN ('asked', 'turning_on', 'on', 'turning_off')`,
  );
  const trees = await Promise.all(
    rows.map((row) => getAutoTree({ db, treeId: brandId<AutoTreeId>({ value: row.tree_id }) })),
  );
  return trees.filter((tree) => tree !== null);
};
