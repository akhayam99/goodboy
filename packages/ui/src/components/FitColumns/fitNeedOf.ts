import type { FitColumn } from './fitColumnsOf';

type Params = {
  readonly columns: ReadonlyArray<FitColumn>;
  readonly gapPx: number;
  readonly edgePx: number;
};

export const fitNeedOf = ({ columns, gapPx, edgePx }: Params): number => {
  const gaps = Math.max(0, columns.length - 1) * gapPx;
  return columns.reduce((sum, column) => sum + column.minPx, 0) + gaps + edgePx * 2;
};
