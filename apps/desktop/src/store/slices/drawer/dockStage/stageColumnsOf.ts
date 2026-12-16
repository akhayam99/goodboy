import type { DrawerGrid } from '../state';
import { stagePanelsOf } from './stagePanelsOf';

type Params = {
  readonly grid: Pick<DrawerGrid, 'columns' | 'stage'>;
};

export const stageColumnsOf = ({ grid }: Params): DrawerGrid['columns'] =>
  stagePanelsOf({ grid }).map((panel) => [panel]);
