type Params = {
  readonly index: number;
  readonly count: number;
  readonly length: number;
};

const AROUND_SHOWN = 1;

export const windowStartOf = ({ index, count, length }: Params): number =>
  Math.min(Math.max(index - AROUND_SHOWN, 0), length - count);
