import { listAutoAttemptsOfDelegation, type AutoDelegation, type Database } from '@goodboy/db';
import { isProviderUsable } from '@goodboy/core/providers';
import type { AutoPorts } from '../ports';
import { failoverOf } from './failoverOf';

type Params = {
  readonly db: Database;
  readonly delegation: AutoDelegation;
  readonly ports: Pick<AutoPorts, 'readProviderAvailability'>;
};

export const isFailoverWaiting = async ({ db, delegation, ports }: Params): Promise<boolean> => {
  const attempts = await listAutoAttemptsOfDelegation({ db, delegationId: delegation.id });
  const latest = attempts[attempts.length - 1];
  if (latest === undefined || latest.state !== 'starting' || latest.runId !== null) {
    return false;
  }
  const failover = failoverOf({ baseline: latest.baseline });
  return (
    failover !== null &&
    failover.isAsked &&
    !isProviderUsable({ state: ports.readProviderAvailability({ provider: failover.from }) })
  );
};
