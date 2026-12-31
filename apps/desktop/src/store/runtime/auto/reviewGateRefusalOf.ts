import {
  isReviewDeferred,
  reviewRefusalOf,
  reviewWorkOf,
  reviewWorkOfPatch,
  type PickableMount,
} from '@goodboy/core/auto';
import { listAutoDelegations, type AutoTree } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { isPlaceMount } from './mount/isPlaceMount';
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
  const rows = await listAutoDelegations({ db: ctx.db, treeId: tree.id });
  const delegations = rows.map((row) => ({
    role: row.role,
    outcome: row.outcome,
    request: row.request,
    result: row.result,
    createdAt: row.createdAt,
    settledAt: row.settledAt,
  }));
  const recent = reviewWorkOf({ delegations, isBatchWithWriter });
  const named = namedReviewMountOf({
    task,
    mountId,
    primaryMountId: tree.primaryMountId,
    mounts,
  });
  if (named === null || isPlaceMount({ mount: named })) {
    return reviewRefusalOf({ work: recent });
  }
  if (named.worktreePath === null || isReviewDeferred({ delegations, isBatchWithWriter })) {
    return null;
  }
  const patch = await ctx.ports.readReviewPatch({ sessionId, worktreePath: named.worktreePath });
  if (patch === null || patch.trim() === '') {
    return null;
  }
  const work = reviewWorkOfPatch({ patch, isForcePush: recent?.isForcePush === true });
  return reviewRefusalOf({ work, scope: 'named' });
};
