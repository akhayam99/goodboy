import type { ChipCall } from './callChipTypes';

export const LIVE_BEFORE_START_MS = 5 * 60_000;
export const LIVE_AFTER_END_MS = 15 * 60_000;

type Params = {
  readonly calls: ReadonlyArray<ChipCall>;
  readonly now: number;
};

export const liveCallOf = ({ calls, now }: Params): ChipCall | null => {
  let latest: ChipCall | null = null;
  for (const call of calls) {
    const isLive = now >= call.start - LIVE_BEFORE_START_MS && now <= call.end + LIVE_AFTER_END_MS;
    if (isLive && (latest === null || call.start > latest.start)) {
      latest = call;
    }
  }
  return latest;
};
