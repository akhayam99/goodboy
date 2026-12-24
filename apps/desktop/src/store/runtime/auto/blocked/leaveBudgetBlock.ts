import { AUTO_BLOCK_TEXT, autoRemainingForGates, turnGate } from '@goodboy/core/auto';
import { readAutoTreeSpend, type AutoTree } from '@goodboy/db';
import { resumePhaseOf } from './resumePhaseOf';
import type { AgentVerbContext } from '../verbContext';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
};

export const leaveBudgetBlock = async ({ ctx, tree }: Params): Promise<void> => {
  if (tree.phase !== 'blocked' || tree.blockedReason !== AUTO_BLOCK_TEXT.budget) {
    return;
  }
  const spend = await readAutoTreeSpend({ db: ctx.db, treeId: tree.id });
  const gate = turnGate({
    noProgressStreak: 0,
    remainingUsd: autoRemainingForGates({ spend }),
  });
  if (gate !== null) {
    return;
  }
  await ctx.scheduler.transition({
    treeId: tree.id,
    expect: { phaseRev: tree.phaseRev, generation: tree.generation, from: ['blocked'] },
    to: await resumePhaseOf({ ctx, tree }),
    patch: { blockedReason: null },
  });
};
