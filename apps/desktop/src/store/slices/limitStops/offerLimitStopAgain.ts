import { moveLimitContinuation } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { sessionById } from '../sessions/sessionIndex';
import { keepLimitStops } from './keepLimitStops';
import { limitStopReads } from './limitStopReads';
import type { LimitStop } from './state';
import type { LimitStopsDeps } from './types';

type Params = LimitStopsDeps & {
  readonly stop: LimitStop;
};

export const offerLimitStopAgain = async ({ set, get, stop }: Params): Promise<boolean> => {
  limitStopReads.claim();
  let hasMoved = false;
  try {
    hasMoved = await moveLimitContinuation({
      db: tauriDatabase,
      id: stop.runId,
      from: 'starting',
      to: 'offered',
      nowMs: Date.now(),
    });
  } catch (error) {
    await get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't save the continuation",
      error,
      sessionId: stop.sessionId,
    });
  }
  limitStopReads.claim();
  if (!hasMoved || sessionById(get().sessions, stop.sessionId) === undefined) {
    return hasMoved;
  }
  set((state) => ({
    limitStops: {
      ...keepLimitStops({ stops: state.limitStops, withoutAgentId: stop.agentId }),
      [stop.runId]: { ...stop, isScheduled: false },
    },
  }));
  return true;
};
