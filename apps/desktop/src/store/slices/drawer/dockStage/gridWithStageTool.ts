import { bottomOf } from '../dockBottom/bottomOf';
import type { DrawerGrid } from '../state';
import { stageOf } from './stageOf';
import { stagePanelOf } from './stagePanelOf';

type Params = {
  readonly grid: DrawerGrid;
  readonly key: string;
};

const STAGE_GUEST_CAP = 2;

export const gridWithStageTool = ({ grid, key }: Params): DrawerGrid | null => {
  const panel = stagePanelOf({ grid, key });
  const isGrouped = Object.values(grid.tabs ?? {}).some((tab) => tab.keys.includes(key));
  const staged = grid.stage?.keys ?? [];
  if (panel === undefined || isGrouped) {
    return null;
  }
  if (!staged.includes(key) && staged.length >= STAGE_GUEST_CAP) {
    return null;
  }
  const { bottom, stage, ...rest } = grid;
  void stage;
  return {
    ...rest,
    focus: { at: 'tool', kind: panel.kind },
    ...bottomOf({
      keys: (bottom?.keys ?? []).filter((candidate) => candidate !== key),
      height: bottom?.height,
    }),
    ...stageOf({ keys: staged.includes(key) ? staged : [...staged, key] }),
  };
};
