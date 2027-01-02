type Params = {
  readonly weights: ReadonlyArray<number>;
  readonly index: number;
};

const SAME_SHARE = 0.01;

export const paneWeightsWithShare = ({ weights, index }: Params): ReadonlyArray<number> => {
  const even = 1 / weights.length;
  const isEven = weights.every((weight) => Math.abs(weight - even) <= SAME_SHARE);
  if (isEven) {
    return Array.from({ length: weights.length + 1 }, () => 1 / (weights.length + 1));
  }
  return weights.flatMap((weight, at) => (at === index ? [weight / 2, weight / 2] : [weight]));
};
