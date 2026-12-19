import { autoJobOfName, AUTO_NOTED_CODE } from '@goodboy/core/auto';
import { getAutoTree, listAutoDelegations, type AutoDelegation, type AutoTree } from '@goodboy/db';
import { delegationReplacesOf } from '../../../../features/auto/delegationReplacesOf';
import { writeRefusal } from '../mount/writeRefusal';
import type { AgentVerbContext } from '../verbContext';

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
    const isSettled = delegation.state === 'settled';
    if (
      isOver ||
      (isSettled &&
        (delegation.outcome !== 'blocked' || isReplacedByOther({ delegation, delegations })))
    ) {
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
      for (const ask of denied) {
        await writeRefusal({
          ctx,
          tree: full,
          runId: ask.runId,
          action: 'ask',
          code: AUTO_NOTED_CODE,
          text:
            ask.fact === undefined
              ? `App fact: the ${delegation.role} asked to run \`${ask.call}\` and nobody answered, so it was denied and not run. Ask the user, or give it to the job whose row covers it.`
              : `App fact: the ${delegation.role} asked to run \`${ask.call}\` and nobody answered. ${ask.fact}`,
          roles: [],
          joinKey: `ask-denied:${ask.toolUseId}`,
        });
      }
    }
  }
};
