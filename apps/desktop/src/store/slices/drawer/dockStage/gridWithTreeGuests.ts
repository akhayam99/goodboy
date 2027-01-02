import { paneToolsOf, type PaneNode } from '@goodboy/ui';
import type { DrawerGrid } from '../state';
import { gridWithoutStageTool } from './gridWithoutStageTool';

type Params = {
  readonly grid: DrawerGrid;
  readonly tree: PaneNode | null;
};

export const gridWithTreeGuests = ({ grid, tree }: Params): DrawerGrid => {
  const onStage = paneToolsOf({ tree }).map((tool) => tool.key);
  return (grid.stage?.keys ?? [])
    .filter((key) => !onStage.includes(key))
    .reduce((current, key) => gridWithoutStageTool({ grid: current, key }) ?? current, grid);
};
