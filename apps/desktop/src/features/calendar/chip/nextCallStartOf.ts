import type { ChipCall } from './callChipTypes';

type Params = {
  readonly calls: ReadonlyArray<ChipCall>;
  readonly endAt: number;
};

export const nextCallStartOf = ({ calls, endAt }: Params): number | null => {
  const starts = calls
    .filter((call) => call.start >= endAt && call.isDeclined !== true)
    .map((call) => call.start);
  return starts.length === 0 ? null : Math.min(...starts);
};
