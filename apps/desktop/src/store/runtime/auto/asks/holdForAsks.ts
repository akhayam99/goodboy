import { listAutoDelegations, type AutoOutboxRow, type AutoTree } from '@goodboy/db';
import { delegationIdsOfRow } from '../returns/delegationIdsOfRow';
import type { AgentVerbContext } from '../verbContext';
import { openAsksOf } from './openAsksOf';

export type HoldForAsksParams = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  pending: ReadonlyArray<AutoOutboxRow>;
}>;

export type HeldForAsks = Readonly<{
  free: ReadonlyArray<AutoOutboxRow>;
  held: ReadonlyArray<AutoOutboxRow>;
}>;

export const holdForAsks = async ({
  ctx,
  tree,
  pending,
}: HoldForAsksParams): Promise<HeldForAsks> => {
  const results = pending.filter(
    (row) => row.kind === 'results' && row.generation === tree.generation,
  );
  if (results.length === 0) {
    return { free: pending, held: [] };
  }
  const delegations = await listAutoDelegations({ db: ctx.db, treeId: tree.id });
  const held: AutoOutboxRow[] = [];
  for (const row of results) {
    const ids = delegationIdsOfRow({ row });
    const asks = await Promise.all(
      delegations
        .filter((delegation) => ids.includes(delegation.id))
        .map((delegation) => openAsksOf({ ctx, tree, delegation, delegations })),
    );
    if (asks.some((open) => open.length > 0)) {
      held.push(row);
    }
  }
  return { free: pending.filter((row) => !held.includes(row)), held };
};
