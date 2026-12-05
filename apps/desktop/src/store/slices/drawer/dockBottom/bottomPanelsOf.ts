import type { DrawerGrid, OpenDrawer } from '../state';

type Params = {
  readonly grid: Pick<DrawerGrid, 'columns' | 'bottom'>;
};

export const bottomPanelsOf = ({ grid }: Params): ReadonlyArray<OpenDrawer> => {
  const open = grid.columns.flat();
  return (grid.bottom?.keys ?? []).flatMap((key) => open.find((panel) => panel.kind === key) ?? []);
};
