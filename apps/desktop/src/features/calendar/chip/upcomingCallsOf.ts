import type { ChipCall } from './callChipTypes';

type Params = {
  readonly live: ReadonlyArray<ChipCall>;
  readonly now: number;
};

export const upcomingCallsOf = ({ live, now }: Params): ReadonlyArray<ChipCall> =>
  live.filter((call) => call.end > now);
