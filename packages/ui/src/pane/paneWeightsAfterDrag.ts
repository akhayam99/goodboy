type Params = {
  readonly weights: ReadonlyArray<number>;
  readonly index: number;
  readonly size: number;
  readonly room: number;
};

export const paneWeightsAfterDrag = ({
  weights,
  index,
  size,
  room,
}: Params): ReadonlyArray<number> => {
  const first = weights[index];
  const second = weights[index + 1];
  if (first === undefined || second === undefined || room <= 0) {
    return weights;
  }
  const pair = first + second;
  const next = Math.min(pair, Math.max(0, size / room));
  return weights.map((weight, at) => {
    if (at === index) {
      return next;
    }
    return at === index + 1 ? pair - next : weight;
  });
};
