import { reviewRefusalOf, reviewWorkOf } from '@goodboy/core/auto';
import { listAutoDelegations, type AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from './verbContext';

type RefusalParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly isBatchWithWriter: boolean;
};

export const reviewGateRefusalOf = async ({
  ctx,
  tree,
  isBatchWithWriter,
}: RefusalParams): Promise<string | null> => {
  const rows = await listAutoDelegations({ db: ctx.db, treeId: tree.id });
  const work = reviewWorkOf({
    delegations: rows.map((row) => ({
      role: row.role,
      outcome: row.outcome,
      request: row.request,
      result: row.result,
      createdAt: row.createdAt,
      settledAt: row.settledAt,
    })),
    isBatchWithWriter,
  });
  return reviewRefusalOf({ work });
};
