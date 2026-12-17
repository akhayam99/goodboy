import type { DrawerGrid } from '../state';

type Params = {
  readonly grid: Pick<DrawerGrid, 'columns' | 'stage'>;
};

export const stageColumnsOf = ({ grid }: Params): DrawerGrid['columns'] => {
  const open = grid.columns.flat();
  return (grid.stage?.keys ?? []).flatMap((key) => {
    const panel = open.find((candidate) => candidate.kind === key);
    return panel === undefined ? [] : [[panel]];
  });
};
