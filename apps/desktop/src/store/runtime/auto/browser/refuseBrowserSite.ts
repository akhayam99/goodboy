import { browserAskOf } from '@goodboy/core/auto';
import { getAutoDelegation, getAutoTree, type AutoDelegation } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';

type Params = Readonly<{
  ctx: AgentVerbContext;
  delegationId: AutoDelegation['id'];
}>;

export const refuseBrowserSite = async ({ ctx, delegationId }: Params): Promise<void> => {
  const delegation = await getAutoDelegation({ db: ctx.db, delegationId });
  const ask = delegation === null ? null : browserAskOf({ request: delegation.request });
  if (delegation?.state !== 'awaiting_confirm' || ask === null) {
    return;
  }
  const tree = await getAutoTree({ db: ctx.db, treeId: delegation.treeId });
  if (tree !== null) {
    await ctx.ports.refuseSite({ sessionId: tree.sessionId, site: ask.site });
  }
};
