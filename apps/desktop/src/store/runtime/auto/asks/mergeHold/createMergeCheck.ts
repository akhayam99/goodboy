import type { AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../../verbContext';
import { checkMergeHolds } from './checkMergeHolds';
import { treesWithMergeOf } from './treesWithMergeOf';

const CHECK_EVERY_MS = 60_000;

type Params = {
  readonly ctx: AgentVerbContext;
  readonly isTreeHere: (tree: AutoTree) => boolean;
};

export const createMergeCheck = ({ ctx, isTreeHere }: Params): (() => Promise<void>) => {
  let dueAt = 0;
  return async (): Promise<void> => {
    if (ctx.now() < dueAt) {
      return;
    }
    dueAt = ctx.now() + CHECK_EVERY_MS;
    const trees = await treesWithMergeOf({ db: ctx.db });
    await checkMergeHolds({ ctx, trees: trees.filter((tree) => isTreeHere(tree)) });
  };
};
