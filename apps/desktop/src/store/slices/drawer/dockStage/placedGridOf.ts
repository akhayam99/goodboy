import { DOCK_BOTTOM_CAP } from '@goodboy/ui';
import type { AppState } from '../../../types';
import { bottomOf } from '../dockBottom/bottomOf';
import { EMPTY_DRAWER_GRID, type DrawerGrid } from '../state';
import { stagedKeysShownOf } from '../../../../shared/navigation/stagedKeysShownOf';

type Params = {
  readonly state: Pick<AppState, 'drawerGrid' | 'currentSessionId' | 'appStudio'>;
};

type GridParams = {
  readonly grid: DrawerGrid;
};

const placed = new WeakMap<DrawerGrid, DrawerGrid>();

const withoutStageOf = ({ grid }: GridParams): DrawerGrid => {
  const { stage, bottom, ...rest } = grid;
  const open = new Set<string>(grid.columns.flat().map((panel) => panel.kind));
  const keys = [
    ...(bottom?.keys ?? []),
    ...(stage?.keys ?? []).filter((key) => open.has(key)),
  ].slice(0, DOCK_BOTTOM_CAP);
  return { ...rest, ...bottomOf({ keys, height: bottom?.height }) };
};

export const placedGridOf = ({ state }: Params): DrawerGrid => {
  const grid = state.drawerGrid ?? EMPTY_DRAWER_GRID;
  if (grid.stage === undefined || stagedKeysShownOf({ state }).length > 0) {
    return grid;
  }
  const known = placed.get(grid);
  if (known !== undefined) {
    return known;
  }
  const next = withoutStageOf({ grid });
  placed.set(grid, next);
  return next;
};
