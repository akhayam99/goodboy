import { handBackLimitContinuation } from '@goodboy/db';
import type { LimitContinuationState, ProviderRunId, SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { sessionById } from '../sessions/sessionIndex';
import { keepLimitStops } from './keepLimitStops';
import { limitStopReads } from './limitStopReads';
import { ownStarts } from './ownStarts';
import type { LimitStop } from './state';
import type { LimitStopsDeps } from './types';

type Params = LimitStopsDeps & {
  readonly runId: ProviderRunId;
  readonly sessionId: SessionId;
  readonly to: Exclude<LimitContinuationState, 'starting'>;
  readonly stop: LimitStop | null;
};

export const returnLimitStop = async ({
  set,
  get,
  runId,
  sessionId,
  to,
  stop,
}: Params): Promise<void> => {
  limitStopReads.claim();
  let hasMoved = false;
  try {
    hasMoved = await handBackLimitContinuation({ db: tauriDatabase, id: runId, to });
  } catch (error) {
    await get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't save the continuation",
      error,
      sessionId,
    });
  } finally {
    ownStarts.close({ runId });
  }
  limitStopReads.claim();
  if (!hasMoved || sessionById(get().sessions, sessionId) === undefined) {
    return;
  }
  if (stop === null) {
    void get().startDueLimitStops();
    return;
  }
  set((state) => ({
    limitStops: {
      ...keepLimitStops({ stops: state.limitStops, withoutAgentId: stop.agentId }),
      [runId]: { ...stop, isScheduled: to === 'scheduled' },
    },
  }));
};
