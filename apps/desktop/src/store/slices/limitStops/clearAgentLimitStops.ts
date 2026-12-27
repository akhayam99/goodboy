import { deleteAgentLimitContinuations } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { keepLimitStops } from './keepLimitStops';
import { limitStopReads } from './limitStopReads';
import type { ClearAgentLimitStopsParams, LimitStopsDeps } from './types';

export const clearAgentLimitStops = ({ set, get }: LimitStopsDeps) => {
  return async ({ agentId }: ClearAgentLimitStopsParams): Promise<void> => {
    const stop = Object.values(get().limitStops).find((entry) => entry.agentId === agentId);
    if (stop === undefined) {
      return;
    }
    limitStopReads.claim();
    try {
      await deleteAgentLimitContinuations({ db: tauriDatabase, agentId });
    } catch (error) {
      console.warn('forgetting the continue of an agent with a new turn failed', error);
    }
    limitStopReads.claim();
    set((state) => ({
      limitStops: keepLimitStops({ stops: state.limitStops, withoutRunId: stop.runId }),
    }));
  };
};
