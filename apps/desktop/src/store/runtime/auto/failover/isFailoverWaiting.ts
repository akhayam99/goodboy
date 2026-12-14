import { listAutoAttemptsOfDelegation, type AutoDelegation, type Database } from '@goodboy/db';
import { failoverOf } from './failoverOf';

type Params = {
  readonly db: Database;
  readonly delegation: AutoDelegation;
  readonly nowMs: number;
};

export const isFailoverWaiting = async ({ db, delegation, nowMs }: Params): Promise<boolean> => {
  const attempts = await listAutoAttemptsOfDelegation({ db, delegationId: delegation.id });
  const latest = attempts[attempts.length - 1];
  if (latest === undefined || latest.state !== 'starting' || latest.runId !== null) {
    return false;
  }
  const failover = failoverOf({ baseline: latest.baseline });
  return failover !== null && failover.nextCheckAt > nowMs;
};
