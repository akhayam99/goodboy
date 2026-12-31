import {
  getAutoTree,
  listAutoDelegations,
  listAutoOutbox,
  listOpenAutoDelegations,
} from '@goodboy/db';
import { holdForAsks } from './asks/holdForAsks';
import { openMergeNumberOf } from './asks/openMergeNumberOf';
import type { AgentCommand, BridgeOutcome } from './ports';
import { refuseOutcome } from './refuseOutcome';
import type { AgentVerbContext } from './verbContext';

export type FinishTreeParams = Readonly<{
  ctx: AgentVerbContext;
  command: AgentCommand;
}>;

export const finishTree = async ({ ctx, command }: FinishTreeParams): Promise<BridgeOutcome> => {
  const open = await listOpenAutoDelegations({ db: ctx.db, treeId: command.grant.treeId });
  if (open.length > 0) {
    return refuseOutcome({
      code: 'tree_busy',
      message: `${open.length} of your agents are still working or waiting for an answer. Finish when they are done.`,
    });
  }
  const pending = await listAutoOutbox({
    db: ctx.db,
    treeId: command.grant.treeId,
    states: ['pending'],
  });
  const tree = await getAutoTree({ db: ctx.db, treeId: command.grant.treeId });
  const held = tree === null ? [] : (await holdForAsks({ ctx, tree, pending })).held;
  if (held.length > 0) {
    return refuseOutcome({
      code: 'tree_busy',
      message:
        'The user has not answered a permission request of one of your agents. Tell them it waits, end your turn, and finish after the answer.',
    });
  }
  const waiting = pending.filter((row) => row.kind !== 'user');
  if (waiting.length > 0) {
    return refuseOutcome({
      code: 'tree_busy',
      message: 'Results or questions from your agents are still waiting for you. Read them first.',
    });
  }
  const mergeNumber = openMergeNumberOf({
    delegations: await listAutoDelegations({ db: ctx.db, treeId: command.grant.treeId }),
    generation: command.grant.generation,
  });
  if (mergeNumber !== null) {
    return refuseOutcome({
      code: 'tree_busy',
      message: `The user has not said yet whether #${mergeNumber} merges when its checks pass. Tell them it waits, end your turn, and finish after the answer.`,
    });
  }
  return {
    isOk: true,
    data: { finished: true, next: 'Tell the user plainly what happened, then end your turn.' },
  };
};
