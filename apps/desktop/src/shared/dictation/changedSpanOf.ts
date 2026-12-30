type Params = {
  readonly from: string;
  readonly to: string;
};

type ChangedSpan = {
  readonly start: number;
  readonly tail: number;
};

export const changedSpanOf = ({ from, to }: Params): ChangedSpan => {
  const shortest = Math.min(from.length, to.length);
  let start = 0;
  while (start < shortest && from[start] === to[start]) {
    start += 1;
  }
  let tail = 0;
  while (tail < shortest - start && from[from.length - 1 - tail] === to[to.length - 1 - tail]) {
    tail += 1;
  }
  return { start, tail };
};
