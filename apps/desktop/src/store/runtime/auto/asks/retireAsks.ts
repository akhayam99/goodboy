import { autoJobOfName } from '@goodboy/core/auto';
import { getAutoTree, listAutoDelegations, type AutoDelegation, type AutoTree } from '@goodboy/db';
import { delegationReplacesOf } from '../../../../features/auto/delegationReplacesOf';
import { isAutoReturnDecided } from '../../../../features/auto/isAutoReturnDecided';
import type { AgentVerbContext } from '../verbContext';
import { noteDeniedAsks } from './noteDeniedAsks';

export type RetireAsksParams = Readonly<{
  ctx: AgentVerbContext;
  tree: Pick<AutoTree, 'id' | 'sessionId' | 'phase'>;
}>;

type ReplacedParams = {
  readonly delegation: AutoDelegation;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

const isReplacedByOther = ({ delegation, delegations }: ReplacedParams): boolean =>
  delegations.some(
    (later) =>
      later.id !== delegation.id &&
      later.childAgentId !== delegation.childAgentId &&
      delegationReplacesOf({ delegation: later }) === delegation.id,
  );

export const retireAsks = async ({ ctx, tree }: RetireAsksParams): Promise<void> => {
  const delegations = await listAutoDelegations({ db: ctx.db, treeId: tree.id });
  const isOver = tree.phase === 'finished' || tree.phase === 'stopped';
  const latest = new Map<string, AutoDelegation>();
  for (const delegation of delegations) {
    const kept = latest.get(delegation.childAgentId);
    if (kept === undefined || kept.createdAt <= delegation.createdAt) {
      latest.set(delegation.childAgentId, delegation);
    }
  }
  for (const delegation of latest.values()) {
    const isClosed =
      delegation.state === 'settled' &&
      (delegation.outcome !== 'blocked' ||
        isAutoReturnDecided({ delegation, delegations }) ||
        isReplacedByOther({ delegation, delegations }));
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
