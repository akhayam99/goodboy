import { sampledBirthIdOf } from './sampledBirthIdOf';
import type { GetFn, StopLeftoversParams } from './types';

export const stopLeftovers = (get: GetFn) => {
  return async ({ pids }: StopLeftoversParams): Promise<number> => {
    let stopped = 0;
    const snapshot = get().monitorSnapshot;
    const births = pids.map((pid) => sampledBirthIdOf({ snapshot, pid }));
    for (const [index, pid] of pids.entries()) {
      const birthId = births[index] ?? null;
      const result = await get().stopProcess({ pid, isForced: false, birthId });
      if (result?.outcome === 'stopped') {
        stopped += 1;
      }
    }
    return stopped;
  };
};
