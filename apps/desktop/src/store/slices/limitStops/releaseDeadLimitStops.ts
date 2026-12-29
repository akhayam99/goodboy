import { releaseDeadLimitContinuations } from '@goodboy/db';
import { currentWindowLabel, openWindowLabels } from '../../../features/workspace/window';
import { tauriDatabase } from '../../../shared/lib/db';
import { readLaunchId } from '../../../shared/lib/readLaunchId';
import { limitClaimerOf } from './limitClaimerOf';
import { ownStarts } from './ownStarts';

export const releaseDeadLimitStops = async (): Promise<void> => {
  const launchId = await readLaunchId();
  if (launchId === null) {
    return;
  }
  const own = currentWindowLabel();
  const labels = await openWindowLabels();
  await releaseDeadLimitContinuations({
    db: tauriDatabase,
    ownIds: ownStarts.ids(),
    otherClaimers: labels
      .filter((label) => label !== own)
      .map((label) => limitClaimerOf({ launchId, label })),
    nowMs: Date.now(),
  });
};
