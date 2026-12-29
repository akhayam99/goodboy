import { claimLimitContinuation } from '@goodboy/db';
import type { LimitContinuationState, ProviderRunId } from '@goodboy/types';
import { currentWindowLabel } from '../../../features/workspace/window';
import { tauriDatabase } from '../../../shared/lib/db';
import { readLaunchId } from '../../../shared/lib/readLaunchId';
import { limitClaimerOf } from './limitClaimerOf';
import { ownStarts } from './ownStarts';

type Params = {
  readonly runId: ProviderRunId;
  readonly from: Exclude<LimitContinuationState, 'starting'>;
};

export const claimLimitStop = async ({ runId, from }: Params): Promise<boolean> => {
  if (ownStarts.has({ runId })) {
    return false;
  }
  ownStarts.open({ runId });
  let isClaimed = false;
  try {
    isClaimed = await claimLimitContinuation({
      db: tauriDatabase,
      id: runId,
      from,
      claimedBy: limitClaimerOf({ launchId: await readLaunchId(), label: currentWindowLabel() }),
    });
  } finally {
    if (!isClaimed) {
      ownStarts.close({ runId });
    }
  }
  return isClaimed;
};
