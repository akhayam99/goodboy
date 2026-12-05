import type { DrawerGrid } from '../state';
import { bottomPanelsOf } from './bottomPanelsOf';

type Params = {
  readonly grid: Pick<DrawerGrid, 'columns' | 'bottom'>;
};

export const bottomColumnsOf = ({ grid }: Params): DrawerGrid['columns'] =>
  bottomPanelsOf({ grid }).map((panel) => [panel]);
