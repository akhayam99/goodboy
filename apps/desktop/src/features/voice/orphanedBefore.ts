import { readLaunchId } from '../../shared/lib/readLaunchId';
import { hasOtherAppWindow } from '../workspace/hasOtherAppWindow';

export const orphanedBefore = async (): Promise<number | null> => {
  const hasOther = await hasOtherAppWindow().catch(() => true);
  if (!hasOther) {
    return Math.floor(performance.timeOrigin);
  }
  const launchedAt = Number((await readLaunchId())?.split('-')[0]);
  return Number.isSafeInteger(launchedAt) && launchedAt > 0 ? launchedAt : null;
};
