import { DOCK_BOTTOM_CAP, type DockMoveTarget } from '@goodboy/ui';
import type { DrawerGrid, WorkspaceToolKind } from './state';

type Params = {
  readonly grid: DrawerGrid;
  readonly kind: WorkspaceToolKind;
};

type DockPlaceMove = {
  readonly to: 'bottom' | 'right';
  readonly target: DockMoveTarget;
};

export const dockPlaceMoveOf = ({ grid, kind }: Params): DockPlaceMove | null => {
  const isOpen = grid.columns.some((column) => column.some((panel) => panel.kind === kind));
  if (!isOpen) {
    return null;
  }
  const bottom = grid.bottom?.keys ?? [];
  if (bottom.includes(kind)) {
    return { to: 'right', target: { at: 'page' } };
  }
  if (bottom.length >= DOCK_BOTTOM_CAP) {
    return null;
  }
  return { to: 'bottom', target: { at: 'bottom', index: bottom.length } };
};
