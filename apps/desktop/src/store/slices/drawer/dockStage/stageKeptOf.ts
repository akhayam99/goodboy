import type { DrawerGrid } from '../state';

type Params = {
  readonly grid: Pick<DrawerGrid, 'stage'>;
};

export const stageKeptOf = ({ grid }: Params): Pick<DrawerGrid, 'stage'> =>
  grid.stage === undefined ? {} : { stage: grid.stage };
