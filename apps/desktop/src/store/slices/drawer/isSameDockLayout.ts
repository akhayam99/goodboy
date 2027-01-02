import type { DrawerGrid } from './state';

type Params = {
  readonly first: DrawerGrid;
  readonly second: DrawerGrid;
};

export const isSameDockLayout = ({ first, second }: Params): boolean =>
  first === second ||
  (first.columns === second.columns &&
    first.tabs === second.tabs &&
    first.bottom === second.bottom &&
    first.stage === second.stage &&
    first.terminals === second.terminals &&
    first.widths === second.widths &&
    first.splits === second.splits);
