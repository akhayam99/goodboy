import type { LimitStopsState } from './state';

type Params = {
  readonly state: LimitStopsState;
};

export const isLimitClockOn = ({ state }: Params): boolean =>
  state.limitStopsWorkspaceId !== null &&
  (state.isLimitReadDue || Object.values(state.limitStops).some((stop) => stop.isScheduled));
