import type { DrawerGrid } from '../state';
import { stageOf } from './stageOf';

type Params = {
  readonly grid: DrawerGrid;
  readonly key: string;
};

export const gridWithoutStageTool = ({ grid, key }: Params): DrawerGrid | null => {
  const staged = grid.stage?.keys ?? [];
  if (!staged.includes(key)) {
    return null;
  }
  const { stage, ...rest } = grid;
  void stage;
  return {
    ...rest,
    ...stageOf({ keys: staged.filter((candidate) => candidate !== key) }),
  };
};
