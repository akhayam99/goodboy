import { getAutoTree, type AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';

type Params = Readonly<{
  ctx: Pick<AgentVerbContext, 'db' | 'scheduler'>;
  treeId: AutoTree['id'];
}>;

export const canSettleEnding = async ({ ctx, treeId }: Params): Promise<boolean> => {
  const tree = await getAutoTree({ db: ctx.db, treeId });
  if (tree === null || tree.stopState === 'confirmed') {
    return true;
  }
  return ctx.scheduler.claim({ treeId });
};
