import { replaceLimitContinuation } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { automaticStarts } from './automaticStarts';
import { AUTOMATIC_STARTS_MAX } from './constants';
import { isStartedOnItsOwn } from './isStartedOnItsOwn';
import { keepLimitStops } from './keepLimitStops';
import { limitStopReads } from './limitStopReads';
import { noticeLimitStop } from './noticeLimitStop';
import type { LimitStopOutcome, LimitStopsDeps, RecordLimitStopParams } from './types';
import { writeLimitStopPayload } from './writeLimitStopPayload';

export const recordLimitStop = ({ set, get }: LimitStopsDeps) => {
  return async ({ stop: stopped }: RecordLimitStopParams): Promise<LimitStopOutcome> => {
    const { agentId, sessionId, runId } = stopped;
    const startsBefore = automaticStarts.countOf({ agentId });
    const isAutomatic = await isStartedOnItsOwn({ get, stop: stopped });
    const isOverMax = startsBefore >= AUTOMATIC_STARTS_MAX;
    const stop = { ...stopped, isScheduled: isAutomatic && !isOverMax };
    limitStopReads.claim();
    let isStored = false;
    try {
      isStored = await replaceLimitContinuation({
        db: tauriDatabase,
        continuation: {
          id: runId,
          agentId,
          sessionId,
          provider: stop.provider,
          resetAtMs: stop.resetAtMs,
          state: stop.isScheduled ? 'scheduled' : 'offered',
          payload: writeLimitStopPayload({ stop }),
          automaticStarts: stop.isScheduled ? startsBefore + 1 : 0,
          updatedAtMs: Date.now(),
        },
      });
    } catch (error) {
      await get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't save the continuation",
        error,
        sessionId,
      });
    }
    limitStopReads.claim();
    set((state) => {
      const kept = keepLimitStops({ stops: state.limitStops, withoutAgentId: agentId });
      return { limitStops: isStored ? { ...kept, [runId]: stop } : kept };
    });
    if (!isStored) {
      return 'failed';
    }
    if (isAutomatic && isOverMax) {
      await noticeLimitStop({
        get,
        stop,
        title: `Stopped after ${AUTOMATIC_STARTS_MAX} usage limits in a row`,
        ending: 'waits for you. Continue it from the session.',
      });
    }
    return stop.isScheduled ? 'scheduled' : 'offered';
  };
};
