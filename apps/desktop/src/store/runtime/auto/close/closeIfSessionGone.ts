import { getAutoTree } from '@goodboy/db';
import type { StopTreeParams } from '../stopTree';
import { closeOrphanTree, isSessionGone } from './closeOrphanTree';

export const closeIfSessionGone = async ({ ctx, treeId }: StopTreeParams): Promise<boolean> => {
  const isOwner = await ctx.scheduler.claim({ treeId });
  const tree = isOwner ? await getAutoTree({ db: ctx.db, treeId }) : null;
  if (tree === null || !(await isSessionGone({ ctx, tree }))) {
    return false;
  }
  if (tree.phase !== 'stopped' || tree.stopState !== 'confirmed') {
    await closeOrphanTree({ ctx, tree });
  }
  return true;
};
