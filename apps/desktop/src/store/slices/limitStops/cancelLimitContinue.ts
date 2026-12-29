import { CHECK_STATE } from '../notifications/errorRecovery';
import { setLimitStopScheduled } from './setLimitStopScheduled';
import type { LimitStopRunParams, LimitStopsDeps } from './types';

export const cancelLimitContinue = ({ set, get }: LimitStopsDeps) => {
  return async ({ runId }: LimitStopRunParams): Promise<void> => {
    const stop = get().limitStops[runId];
    if (stop === undefined || !stop.isScheduled) {
      return;
    }
    try {
      const hasMoved = await setLimitStopScheduled({ set, get, runId, isScheduled: false });
      if (!hasMoved) {
        void get().startDueLimitStops();
      }
    } catch (error) {
      await get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't cancel the continuation",
        error,
        sessionId: stop.sessionId,
      });
    }
  };
};
