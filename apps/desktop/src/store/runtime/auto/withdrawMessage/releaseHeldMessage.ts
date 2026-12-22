import { AUTO_BRANCH_MERGED_REASON } from '@goodboy/core/auto/branch-merged-reason';
import { getAutoOutbox, type AutoTree } from '@goodboy/db';
import { brandId, type AutoOutboxId } from '@goodboy/types';
import type { AgentVerbContext } from '../verbContext';

const ABORT_RELEASE = 'release_held';

export type ReleaseHeldMessageParams = Readonly<{
  ctx: AgentVerbContext;
  treeId: AutoTree['id'];
  rowId: string;
}>;

export const releaseHeldMessage = async ({
  ctx,
  treeId,
  rowId,
}: ReleaseHeldMessageParams): Promise<boolean> => {
  const outboxId = brandId<AutoOutboxId>({ value: rowId });
  const row = await getAutoOutbox({ db: ctx.db, outboxId });
  if (
    row === null ||
    row.treeId !== treeId ||
    row.kind !== 'user' ||
    row.state !== 'dropped' ||
    row.droppedReason !== AUTO_BRANCH_MERGED_REASON
  ) {
    return false;
  }
  const outcome = await ctx.db.transaction({
    statements: [
      {
        sql: `UPDATE auto_outbox
          SET state = 'pending', dropped_reason = NULL,
              payload_json = json_set(payload_json, '$.isMergedWaived', json('true'))
          WHERE tree_id = ? AND generation = ? AND kind = 'user' AND claimed_by IS NULL
            AND state = 'dropped' AND dropped_reason = ?`,
        params: [treeId, row.generation, AUTO_BRANCH_MERGED_REASON],
        abortWhen: 'noChanges',
        abortCode: ABORT_RELEASE,
      },
    ],
  });
  return outcome.status === 'committed';
};
