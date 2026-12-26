import { getAutoTree, listAutoOutbox, type AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';

type Params = Readonly<{
  ctx: Pick<AgentVerbContext, 'db'>;
  treeId: AutoTree['id'];
}>;

export const isStoppedAndQuiet = async ({ ctx, treeId }: Params): Promise<boolean> => {
  const tree = await getAutoTree({ db: ctx.db, treeId });
  if (tree === null || tree.phase !== 'stopped' || tree.stopState !== 'confirmed') {
    return false;
  }
  const pending = await listAutoOutbox({ db: ctx.db, treeId, states: ['pending'] });
  return !pending.some((row) => row.kind === 'user' && row.generation === tree.generation);
};
