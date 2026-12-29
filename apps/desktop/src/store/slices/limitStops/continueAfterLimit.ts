import { CHECK_STATE } from '../notifications/errorRecovery';
import { setLimitStopScheduled } from './setLimitStopScheduled';
import type { LimitStopRunParams, LimitStopsDeps } from './types';

export const continueAfterLimit = ({ set, get }: LimitStopsDeps) => {
  return async ({ runId }: LimitStopRunParams): Promise<void> => {
    const stop = get().limitStops[runId];
    if (stop === undefined || stop.isScheduled) {
      return;
    }
    try {
      await setLimitStopScheduled({ set, get, runId, isScheduled: true });
    } catch (error) {
      await get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't save the continuation",
        error,
        sessionId: stop.sessionId,
      });
      return;
    }
    void get().startDueLimitStops();
  };
};
