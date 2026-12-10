import type { TraceRailPosition } from './traceTypes';

type Params = {
  readonly index: number;
  readonly count: number;
};

export const traceRailPositionOf = ({ index, count }: Params): TraceRailPosition => {
  if (count === 1) {
    return 'only';
  }
  if (index === 0) {
    return 'first';
  }
  return index === count - 1 ? 'last' : 'middle';
};
