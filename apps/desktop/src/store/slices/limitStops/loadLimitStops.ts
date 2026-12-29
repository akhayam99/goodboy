import type { LimitStopsDeps, LoadLimitStopsParams } from './types';

export const loadLimitStops = ({ set, get }: LimitStopsDeps) => {
  return ({ workspaceId }: LoadLimitStopsParams): Promise<void> => {
    set({ limitStopsWorkspaceId: workspaceId, isLimitReadDue: true });
    return get().startDueLimitStops();
  };
};
