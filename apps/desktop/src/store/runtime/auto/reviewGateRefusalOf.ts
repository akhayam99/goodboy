import {
  reviewRefusalOf,
  reviewWorkOf,
  reviewWorkOfPatch,
  type PickableMount,
} from '@goodboy/core/auto';
import { listAutoDelegations, type AutoTree } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { namedReviewMountOf } from './resolveChild/namedReviewMountOf';
import type { AgentVerbContext } from './verbContext';

type RefusalParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly sessionId: SessionId;
  readonly isBatchWithWriter: boolean;
  readonly task: string;
  readonly mountId: string | null;
  readonly mounts: ReadonlyArray<PickableMount>;
};

export const reviewGateRefusalOf = async ({
  ctx,
  tree,
  sessionId,
  isBatchWithWriter,
  task,
  mountId,
  mounts,
}: RefusalParams): Promise<string | null> => {
  const named = namedReviewMountOf({
    task,
    mountId,
    primaryMountId: tree.primaryMountId,
    mounts,
  });
  if (named !== null) {
    if (named.worktreePath === null) {
      return null;
    }
    const patch = await ctx.ports.readReviewPatch({ sessionId, worktreePath: named.worktreePath });
    if (patch === null || patch.trim() === '') {
      return null;
    }
    return reviewRefusalOf({ work: reviewWorkOfPatch({ patch }), scope: 'named' });
  }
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
