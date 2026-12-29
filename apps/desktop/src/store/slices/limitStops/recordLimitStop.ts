import { replaceLimitContinuation } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { keepLimitStops } from './keepLimitStops';
import { limitStopReads } from './limitStopReads';
import type { LimitStopOutcome, LimitStopsDeps, RecordLimitStopParams } from './types';
import { writeLimitStopPayload } from './writeLimitStopPayload';

export const recordLimitStop = ({ set, get }: LimitStopsDeps) => {
  return async ({ stop }: RecordLimitStopParams): Promise<LimitStopOutcome> => {
    const { agentId, sessionId, runId } = stop;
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
          state: 'offered',
          payload: writeLimitStopPayload({ stop }),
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
    return isStored ? 'offered' : 'failed';
  };
};
