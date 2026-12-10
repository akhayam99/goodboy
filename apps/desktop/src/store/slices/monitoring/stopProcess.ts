import { CHECK_STATE } from '../notifications/errorRecovery';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { settleStopping as settle } from './settleStopping';
import { stopRefusalTextOf } from './stopRefusalTextOf';
import type { GetFn, SetFn, StopProcessParams, StopResult } from './types';

export const stopProcess = (set: SetFn, get: GetFn) => {
  return async ({ pid, isForced, birthId }: StopProcessParams): Promise<StopResult | null> => {
    set(settle({ pid, progress: 'stopping' }));
    try {
      const result = await invokeCommand<StopResult>('monitor_stop', {
        pid,
        force: isForced,
        birthId,
      });
      set(settle({ pid, progress: result.outcome === 'still-running' ? 'still-running' : null }));
      if (result.outcome === 'refused') {
        void get().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't stop the process",
          error: new Error(stopRefusalTextOf({ reason: result.reason })),
          severity: 'warning',
        });
      }
      await get().refreshMonitorSnapshot();
      return result;
    } catch (error) {
      set(settle({ pid, progress: null }));
      void get().reportError({ recovery: CHECK_STATE, title: "Couldn't stop the process", error });
      return null;
    }
  };
};
