import type { AutoTree, PlainStatement } from '@goodboy/db';

type Params = {
  readonly treeId: AutoTree['id'];
};

export const takeBackMergesStatement = ({ treeId }: Params): PlainStatement => ({
  sql: `UPDATE auto_delegations
    SET result_json = json_set(result_json, '$.verified.pullRequest.merge.state', 'turning_off')
    WHERE tree_id = ? AND state = 'settled'
      AND json_extract(result_json, '$.verified.pullRequest.merge.state') IN ('on', 'turning_on')`,
  params: [treeId],
});
