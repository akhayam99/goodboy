import { EMPTY_DRAWER_GRID } from '../../store/slices/drawer/state';
import type { AppState } from '../../store/types';

type Params = {
  readonly state: Pick<AppState, 'drawerGrid'>;
};

export const selectHasOpenTool = ({ state }: Params): boolean => {
  const grid = state.drawerGrid ?? EMPTY_DRAWER_GRID;
  return grid.columns.length > 0 || (grid.bottom?.keys.length ?? 0) > 0;
};
