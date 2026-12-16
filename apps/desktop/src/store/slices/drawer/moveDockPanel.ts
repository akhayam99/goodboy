import type { SessionId } from '@goodboy/types';
import { dockLayoutAfterMove, type DockMoveTarget, type DockMoveUnit } from '@goodboy/ui';
import type { SliceDeps } from '../../slice-types';
import { committedDockGrid } from './dockGridMemory/committedDockGrid';
import { gridWithLayout } from './dockTabs/gridWithLayout';
import { layoutOf } from './dockTabs/layoutOf';
import { EMPTY_DRAWER_GRID, type WorkspaceToolKind } from './state';
import { tabGroupsOf } from './dockTabs/tabGroupsOf';

type MoveParams = {
  readonly sessionId: SessionId | null;
  readonly kind: WorkspaceToolKind;
  readonly target: DockMoveTarget;
  readonly unit?: DockMoveUnit;
};

export const moveDockPanel = ({ set, get }: SliceDeps) => {
  return async ({ sessionId, kind, target, unit = 'panel' }: MoveParams): Promise<boolean> => {
    const before = get().drawerGrid ?? EMPTY_DRAWER_GRID;
    const bottom = before.bottom?.keys ?? [];
    const layout = layoutOf({
      columns: before.columns,
      tabs: before.tabs,
      bottom,
      stage: before.stage?.keys,
    });
    const moved = dockLayoutAfterMove({
      columns: layout.columns.map((column) => column.map((panel) => panel.kind)),
      groups: tabGroupsOf({ tabs: before.tabs }),
      bottom,
      key: kind,
      unit,
      target,
    });
    if (moved === null) {
      return false;
    }
    const next = {
      ...gridWithLayout({ grid: before, layout: moved, active: kind }),
      focus: { at: 'tool', kind } as const,
    };
    const isMoved = await committedDockGrid({
      set,
      get,
      sessionId,
      before,
      next,
      failureTitle: "Couldn't move the panel",
    });
    if (!isMoved) {
      return false;
    }
    get().undoable({
      message: 'Panel moved',
      isSilent: true,
      isCurrent: () => (get().drawerGrid ?? EMPTY_DRAWER_GRID) === next,
      undo: () =>
        committedDockGrid({
          set,
          get,
          sessionId,
          before: next,
          next: before,
          failureTitle: "Couldn't bring the panel back",
        }),
    });
    return true;
  };
};
