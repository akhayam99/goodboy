import type { DrawerGrid, OpenDrawer } from '../state';

type Params = {
  readonly grid: Pick<DrawerGrid, 'columns' | 'terminals'>;
  readonly key: string;
};

export const stagePanelOf = ({ grid, key }: Params): OpenDrawer | undefined => {
  const open = grid.columns.flat();
  const direct = open.find((panel) => panel.kind === key);
  if (direct !== undefined) {
    return direct;
  }
  const isExtraTerminal = key !== 'terminal' && Object.keys(grid.terminals ?? {}).includes(key);
  return isExtraTerminal ? open.find((panel) => panel.kind === 'terminal') : undefined;
};
