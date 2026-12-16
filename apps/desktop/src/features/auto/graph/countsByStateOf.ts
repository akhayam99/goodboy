import type { RunGraphRow, RunGraphStateKey } from './runGraphTypes';

type Params = {
  readonly rows: ReadonlyArray<RunGraphRow>;
};

export const countsByStateOf = ({
  rows,
}: Params): Readonly<Partial<Record<RunGraphStateKey, number>>> => {
  const counts: Partial<Record<RunGraphStateKey, number>> = {};
  for (const row of rows) {
    counts[row.stateKey] = (counts[row.stateKey] ?? 0) + 1;
  }
  return counts;
};
