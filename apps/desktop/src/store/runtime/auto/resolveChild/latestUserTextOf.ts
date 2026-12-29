import { isUserPayload, storedOwnTextOf } from '@goodboy/core/auto';
import { listAutoOutbox, type AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';

type LatestUserTextParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
};

export const latestUserTextOf = async ({
  ctx,
  tree,
}: LatestUserTextParams): Promise<string | null> => {
  const rows = await listAutoOutbox({
    db: ctx.db,
    treeId: tree.id,
    kinds: ['user'],
    states: ['pending', 'claimed', 'accepted'],
  });
  const latest = rows.at(-1);
  return latest !== undefined && isUserPayload(latest.payload)
    ? storedOwnTextOf({ value: latest.payload })
    : null;
};
