import { bottomOf } from '../dockBottom/bottomOf';
import type { DrawerGrid } from '../state';
import { stageOf } from './stageOf';

type Params = {
  readonly before: DrawerGrid;
  readonly next: DrawerGrid;
  readonly movedKey: string;
};

export const gridWithStageKept = ({ before, next, movedKey }: Params): DrawerGrid => {
  const keys = (before.stage?.keys ?? []).filter((key) => key !== movedKey);
  if (keys.length === 0 || next.stage !== undefined) {
    return next;
  }
  const { bottom, ...rest } = next;
  const under = (bottom?.keys ?? []).filter((key) => !keys.includes(key));
  return { ...rest, ...bottomOf({ keys: under, height: bottom?.height }), ...stageOf({ keys }) };
};
