import {
  listAutoDelegations,
  listAutoOutbox,
  listOpenAutoDelegations,
  type AutoPhase,
  type AutoTree,
} from '@goodboy/db';
import { chooseDeliveryRows } from '../deliveryRows';
import type { AgentVerbContext } from '../verbContext';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
};

export const resumePhaseOf = async ({ ctx, tree }: Params): Promise<AutoPhase> => {
  const pending = (
    await listAutoOutbox({ db: ctx.db, treeId: tree.id, states: ['pending'] })
  ).filter((row) => row.generation === tree.generation);
  const open = await listOpenAutoDelegations({ db: ctx.db, treeId: tree.id });
  if (pending.some((row) => row.kind === 'results')) {
    return 'merging';
  }
  if (open.length > 0) {
    return 'waiting';
  }
  const next = chooseDeliveryRows({ phase: 'merging', generation: tree.generation, pending });
  if (next.length > 0) {
    return 'merging';
  }
  const all = await listAutoDelegations({ db: ctx.db, treeId: tree.id });
  return all.length > 0 ? 'done' : 'answering';
};
