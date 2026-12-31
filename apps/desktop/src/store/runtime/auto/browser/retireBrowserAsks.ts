import { browserAskOf } from '@goodboy/core/auto';
import { listOpenAutoDelegations, type AutoDelegation, type AutoTree } from '@goodboy/db';
import { confirmDelegation } from '../confirmDelegation';
import type { AgentVerbContext } from '../verbContext';

type Params = Readonly<{
  ctx: AgentVerbContext;
  treeId: AutoTree['id'];
  exceptId: AutoDelegation['id'];
}>;

export const retireBrowserAsks = async ({ ctx, treeId, exceptId }: Params): Promise<void> => {
  const open = await listOpenAutoDelegations({ db: ctx.db, treeId });
  for (const delegation of open) {
    if (
      delegation.id !== exceptId &&
      delegation.state === 'awaiting_confirm' &&
      browserAskOf({ request: delegation.request }) !== null
    ) {
      await confirmDelegation({
        ctx,
        delegationId: delegation.id,
        decision: 'decline',
        isRetired: true,
      });
    }
  }
};
