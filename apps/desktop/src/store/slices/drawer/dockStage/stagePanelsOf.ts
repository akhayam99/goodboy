import type { DrawerGrid, OpenDrawer } from '../state';

type Params = {
  readonly grid: Pick<DrawerGrid, 'columns' | 'stage'>;
};

export const stagePanelsOf = ({ grid }: Params): ReadonlyArray<OpenDrawer> => {
  const open = grid.columns.flat();
  return (grid.stage?.keys ?? []).flatMap((key) => open.find((panel) => panel.kind === key) ?? []);
};
