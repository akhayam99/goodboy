import { isSoloFinish } from '@goodboy/core/auto';
import {
  getAutoTree,
  listAutoDelegations,
  listAutoOutbox,
  listOpenAutoDelegations,
  type AutoDelegation,
  type AutoPhase,
  type AutoTree,
} from '@goodboy/db';
import { holdForAsks } from './asks/holdForAsks';
import { readLatestUserAt } from './returns/readLatestUserAt';
import { readIsLeadClosing } from './level/readIsLeadClosing';
import { isStepRunning } from './returns/isStepRunning';
import { rowsOfSettledStep } from './returns/rowsOfSettledStep';
import { readNextToStart } from './slots/readNextToStart';
import type { AgentVerbContext } from './verbContext';

export type AdvancePhaseParams = Readonly<{
  ctx: AgentVerbContext;
  treeId: AutoTree['id'];
}>;

type TargetParams = {
  readonly tree: AutoTree;
  readonly openCount: number;
  readonly launchableCount: number;
  readonly pendingResultsCount: number;
  readonly pendingCount: number;
  readonly hasDelegations: boolean;
  readonly soloPhase: AutoPhase | null;
};

const targetPhaseOf = ({
  tree,
  openCount,
  launchableCount,
  pendingResultsCount,
  pendingCount,
  hasDelegations,
  soloPhase,
}: TargetParams): AutoPhase | null => {
  const isSoloDone = soloPhase !== null && openCount === 0;
  const idle = (): AutoPhase => {
    if (isSoloDone) {
      return soloPhase;
    }
    if (pendingCount > 0) {
      return 'merging';
    }
    if (openCount > 0) {
      return 'waiting';
    }
    return hasDelegations ? (soloPhase ?? 'done') : 'answering';
  };
  switch (tree.phase) {
    case 'delegating':
      if (tree.activeRunId !== null || launchableCount > 0) {
        return null;
      }
      return pendingResultsCount > 0 && !isSoloDone ? 'merging' : idle();
    case 'waiting':
      if (pendingResultsCount > 0 && !isSoloDone) {
        return 'merging';
      }
      return openCount === 0 ? idle() : null;
    case 'merging':
      return pendingCount === 0 || isSoloDone ? idle() : null;
    case 'answering':
    case 'deciding':
    case 'done':
    case 'finished':
    case 'blocked':
    case 'stopping':
    case 'stopped':
      return null;
    default: {
      const unreachable: never = tree.phase;
      return unreachable;
    }
  }
};

type SoloPhaseParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly hasWaitingResults: boolean;
};

const soloPhaseOf = async ({
  ctx,
  tree,
  delegations,
  hasWaitingResults,
}: SoloPhaseParams): Promise<AutoPhase | null> => {
  if (hasWaitingResults) {
    return null;
  }
  const userAt = await readLatestUserAt({
    db: ctx.db,
    treeId: tree.id,
    generation: tree.generation,
  });
  if (!isSoloFinish({ delegations, generation: tree.generation, userAt })) {
    return null;
  }
  const isClosing = await readIsLeadClosing({ db: ctx.db, treeId: tree.id });
  return isClosing ? 'finished' : 'done';
};

type ReopenParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
};

const reopenStopped = async ({ ctx, tree }: ReopenParams): Promise<boolean> => {
  const pending = await listAutoOutbox({ db: ctx.db, treeId: tree.id, states: ['pending'] });
  if (!pending.some((row) => row.kind === 'user' && row.generation === tree.generation)) {
    return false;
  }
  const applied = await ctx.scheduler.transition({
    treeId: tree.id,
    expect: { phaseRev: tree.phaseRev, generation: tree.generation, from: ['stopped'] },
    to: 'answering',
    patch: { stopState: 'none', blockedReason: null },
  });
  return applied.kind === 'applied';
};

export const advancePhase = async ({ ctx, treeId }: AdvancePhaseParams): Promise<boolean> => {
  const isOwner = await ctx.scheduler.claim({ treeId });
  const tree = isOwner ? await getAutoTree({ db: ctx.db, treeId }) : null;
  if (tree === null) {
    return false;
  }
  if (tree.phase === 'stopped' && tree.stopState === 'confirmed') {
    return reopenStopped({ ctx, tree });
  }
  if (tree.stopState !== 'none') {
    return false;
  }
  const open = await listOpenAutoDelegations({ db: ctx.db, treeId });
  const all = await listAutoDelegations({ db: ctx.db, treeId });
  const waiting = (await listAutoOutbox({ db: ctx.db, treeId, states: ['pending'] })).filter(
    (row) => row.generation === tree.generation,
  );
  const next = await readNextToStart({ db: ctx.db, treeId, open });
  const { free, held } = await holdForAsks({ ctx, tree, pending: waiting });
  const pending = rowsOfSettledStep({
    pending: free,
    isRunning: held.length > 0 || isStepRunning({ open, next }),
  });
  const target = targetPhaseOf({
    tree,
    openCount: open.length + held.length,
    launchableCount: next.starting.length + next.queued.length,
    pendingResultsCount: pending.filter((row) => row.kind === 'results').length,
    pendingCount: pending.length,
    hasDelegations: all.length > 0,
    soloPhase: await soloPhaseOf({
      ctx,
      tree,
      delegations: all,
      hasWaitingResults: waiting.some((row) => row.kind === 'results'),
    }),
  });
  if (target === null || target === tree.phase) {
    return false;
  }
  const applied = await ctx.scheduler.transition({
    treeId,
    expect: { phaseRev: tree.phaseRev, generation: tree.generation, from: [tree.phase] },
    to: target,
  });
  return applied.kind === 'applied';
};
