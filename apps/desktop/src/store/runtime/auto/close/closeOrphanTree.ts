import type { AutoTree } from '@goodboy/db';
import { stopTree } from '../stopTree';
import type { AgentVerbContext } from '../verbContext';

export const ORPHAN_TREE_REASON = 'This task was deleted, so its Lead is closed.';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
};

export const isSessionGone = async ({ ctx, tree }: Params): Promise<boolean> => {
  const rows = await ctx.db.select<{ readonly id: string }>(
    'SELECT id FROM sessions WHERE id = ? AND deleted_at IS NULL LIMIT 1',
    [tree.sessionId],
  );
  return rows.length === 0;
};

export const closeOrphanTree = async ({ ctx, tree }: Params): Promise<void> => {
  await stopTree({ ctx, treeId: tree.id });
  await ctx.db.execute(
    `UPDATE auto_trees SET blocked_reason = ?, updated_at = ?
     WHERE id = ? AND phase = 'stopped'`,
    [ORPHAN_TREE_REASON, ctx.now(), tree.id],
  );
};
