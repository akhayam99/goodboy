import { moveLimitContinuation } from '@goodboy/db';
import type { ProviderRunId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { limitStopReads } from './limitStopReads';
import type { LimitStopsDeps } from './types';

type Params = LimitStopsDeps & {
  readonly runId: ProviderRunId;
  readonly isScheduled: boolean;
};

export const setLimitStopScheduled = async ({
  set,
  runId,
  isScheduled,
}: Params): Promise<boolean> => {
  limitStopReads.claim();
  const hasMoved = await moveLimitContinuation({
    db: tauriDatabase,
    id: runId,
    from: isScheduled ? 'offered' : 'scheduled',
    to: isScheduled ? 'scheduled' : 'offered',
    nowMs: Date.now(),
  });
  limitStopReads.claim();
  if (!hasMoved) {
    return false;
  }
  set((state) => {
    const current = state.limitStops[runId];
    if (current === undefined) {
      return {};
    }
    return { limitStops: { ...state.limitStops, [runId]: { ...current, isScheduled } } };
  });
  return true;
};
