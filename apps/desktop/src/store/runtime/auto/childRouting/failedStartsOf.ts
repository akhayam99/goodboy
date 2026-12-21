import { MODEL_REFUSAL, type AutoDelegationRole } from '@goodboy/core/auto';
import { listAutoAttemptsOfTree, listAutoDelegations, type AutoTree } from '@goodboy/db';
import type { ProviderId } from '@goodboy/types';
import type { AgentVerbContext } from '../verbContext';
import { failoverOf } from '../failover/failoverOf';
import { isStartFailure } from './isStartFailure';
import { storedPickOf } from './storedPickOf';

type Params = {
  readonly ctx: Pick<AgentVerbContext, 'db'>;
  readonly tree: Pick<AutoTree, 'id' | 'generation'>;
  readonly role: AutoDelegationRole;
};

export const failedStartsOf = async ({
  ctx,
  tree,
  role,
}: Params): Promise<ReadonlyArray<ProviderId>> => {
  const attempts = await listAutoAttemptsOfTree({ db: ctx.db, treeId: tree.id });
  const failed = new Set(
    attempts
      .filter(
        (attempt) =>
          attempt.generation === tree.generation &&
          (isStartFailure({ endReason: attempt.endReason }) || attempt.endReason === MODEL_REFUSAL),
      )
      .map((attempt) => attempt.delegationId),
  );
  const refused = attempts.flatMap((attempt) => {
    const moved = failoverOf({ baseline: attempt.baseline });
    return attempt.generation === tree.generation && moved?.failure === MODEL_REFUSAL
      ? [{ delegationId: attempt.delegationId, provider: moved.from }]
      : [];
  });
  if (failed.size === 0 && refused.length === 0) {
    return [];
  }
  const delegations = await listAutoDelegations({ db: ctx.db, treeId: tree.id });
  const providers = delegations.flatMap((delegation) => {
    if (delegation.role !== role) {
      return [];
    }
    const pick = storedPickOf({ routing: delegation.routing });
    return [
      ...(failed.has(delegation.id) && pick !== null ? [pick.provider] : []),
      ...refused
        .filter((entry) => entry.delegationId === delegation.id)
        .map((entry) => entry.provider),
    ];
  });
  return [...new Set(providers)];
};
