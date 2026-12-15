type Params = {
  readonly capUsd: number;
};

const STEP_LADDER_USD: ReadonlyArray<number> = [5, 10, 25, 50, 100, 250, 500, 1000];

const STEP_COUNT = 3;

const STEP_SHARE_OF_CAP = 0.25;

export const leadBudgetStepsOf = ({ capUsd }: Params): ReadonlyArray<number> => {
  const first = STEP_LADDER_USD.findIndex((step) => step >= capUsd * STEP_SHARE_OF_CAP);
  const last = STEP_LADDER_USD.length - STEP_COUNT;
  const from = first === -1 ? last : Math.min(first, last);
  return STEP_LADDER_USD.slice(from, from + STEP_COUNT);
};
