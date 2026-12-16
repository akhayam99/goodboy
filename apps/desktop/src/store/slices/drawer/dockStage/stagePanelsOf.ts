import type { DrawerGrid, OpenDrawer } from '../state';
import { stagePanelOf } from './stagePanelOf';

type Params = {
  readonly grid: Pick<DrawerGrid, 'columns' | 'stage' | 'terminals'>;
};

export const stagePanelsOf = ({ grid }: Params): ReadonlyArray<OpenDrawer> =>
  (grid.stage?.keys ?? []).flatMap((key) => stagePanelOf({ grid, key }) ?? []);
