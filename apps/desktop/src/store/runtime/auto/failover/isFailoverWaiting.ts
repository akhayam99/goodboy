import type { AutoDelegationRole } from '@goodboy/core/auto';
import { isProviderUsable } from '@goodboy/core/providers';
import { listAutoAttemptsOfDelegation, type AutoDelegation, type AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';
import { failoverOf } from './failoverOf';
import { failoverPickOf } from './failoverPickOf';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly delegation: AutoDelegation;
  readonly role: AutoDelegationRole;
};

export const isFailoverWaiting = async ({
  ctx,
  tree,
  delegation,
  role,
}: Params): Promise<boolean> => {
  const attempts = await listAutoAttemptsOfDelegation({ db: ctx.db, delegationId: delegation.id });
  const latest = attempts[attempts.length - 1];
  if (latest === undefined || latest.state !== 'starting' || latest.runId !== null) {
    return false;
  }
  const failover = failoverOf({ baseline: latest.baseline });
  if (failover === null || !failover.isAsked) {
    return false;
  }
  if (
    isProviderUsable({ state: ctx.ports.readProviderAvailability({ provider: failover.from }) })
  ) {
    return false;
  }
  if (failover.isHeld) {
    return true;
  }
  return (await failoverPickOf({ ctx, tree, delegation, from: failover.from, role })) === null;
};
