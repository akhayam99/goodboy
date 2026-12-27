import type { LimitStopsDeps, OpenLimitStopsParams } from './types';

export const openLimitStops = ({ set, get }: LimitStopsDeps) => {
  return ({ workspaceId }: OpenLimitStopsParams): Promise<void> => {
    set({ limitStopsWorkspaceId: workspaceId });
    return get().startDueLimitStops();
  };
};
