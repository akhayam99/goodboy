type Params = {
  readonly capUsd: number;
  readonly stepUsd: number;
};

export const raisedCapTotalOf = ({ capUsd, stepUsd }: Params): number =>
  Math.round((capUsd + stepUsd) * 100) / 100;
