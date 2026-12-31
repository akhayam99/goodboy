import { autoJobOfName } from '@goodboy/core/auto';
import { getAutoTree, listAutoDelegations, type AutoDelegation, type AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';
import { isAskTakenOver } from './isAskTakenOver';
import { noteDeniedAsks } from './noteDeniedAsks';

export type RetireAsksParams = Readonly<{
  ctx: AgentVerbContext;
  tree: Pick<AutoTree, 'id' | 'sessionId' | 'phase'>;
}>;

type EndedParams = {
  readonly delegation: AutoDelegation;
};

const isEndedForGood = ({ delegation }: EndedParams): boolean =>
  delegation.outcome === 'stopped' ||
  (delegation.reviseOf !== null && delegation.outcome !== 'blocked');

export const retireAsks = async ({ ctx, tree }: RetireAsksParams): Promise<void> => {
  const delegations = await listAutoDelegations({ db: ctx.db, treeId: tree.id });
  const isOver = tree.phase === 'finished' || tree.phase === 'stopped';
  const latest = new Map<string, AutoDelegation>();
  for (const delegation of delegations.filter(({ state }) => state !== 'awaiting_confirm')) {
    const kept = latest.get(delegation.childAgentId);
    if (kept === undefined || kept.createdAt <= delegation.createdAt) {
      latest.set(delegation.childAgentId, delegation);
    }
  }
  for (const delegation of latest.values()) {
    const isClosed =
      delegation.state === 'settled' &&
      (isEndedForGood({ delegation }) || isAskTakenOver({ delegation, delegations }));
    if (isOver || isClosed) {
      const job = autoJobOfName({ name: delegation.role });
      const denied = ctx.ports.retireAsks({
        sessionId: tree.sessionId,
        agentId: delegation.childAgentId,
        job,
      });
      const full =
        isOver || denied.length === 0 ? null : await getAutoTree({ db: ctx.db, treeId: tree.id });
      if (full === null) {
        continue;
      }
      await noteDeniedAsks({ ctx, tree: full, delegation, denied });
    }
  }
};
