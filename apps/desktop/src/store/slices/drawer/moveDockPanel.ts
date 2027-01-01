import type { WorkspaceId } from '@goodboy/types';
import type { DockMoveTarget, DockMoveUnit } from '@goodboy/ui';
import type { SliceDeps } from '../../slice-types';
import { committedDockGrid } from './dockGridMemory/committedDockGrid';
import { gridWithStageKept } from './dockStage/gridWithStageKept';
import { placedGridOf } from './dockStage/placedGridOf';
import { gridAfterDockMove } from './gridAfterDockMove';
import {
  EMPTY_DRAWER_GRID,
  EMPTY_TERMINAL_PANEL_VIEW,
  type TerminalPanelKey,
  type WorkspaceToolKind,
} from './state';
import { isSameDockLayout } from './isSameDockLayout';

type MoveParams = {
  readonly workspaceId: WorkspaceId | null;
  readonly kind: WorkspaceToolKind | TerminalPanelKey;
  readonly target: DockMoveTarget;
  readonly unit?: DockMoveUnit;
};

export const moveDockPanel = ({ set, get }: SliceDeps) => {
  return async ({ workspaceId, kind, target, unit = 'panel' }: MoveParams): Promise<boolean> => {
    const before = get().drawerGrid ?? EMPTY_DRAWER_GRID;
    const moved = gridAfterDockMove({
      before: placedGridOf({ state: get() }),
      kind,
      target,
      unit,
    });
    if (moved === null) {
      return false;
    }
    const next = gridWithStageKept({ before, next: moved, movedKey: kind });
    const isMoved = await committedDockGrid({
      set,
      get,
      workspaceId,
      before,
      next,
      failureTitle: "Couldn't move the panel",
    });
    if (!isMoved) {
      return false;
    }
    if (kind === 'terminal:2' || kind === 'terminal:3') {
      const panelKey = kind;
      set((state) => ({
        terminalPanelView: {
          ...(state.terminalPanelView ?? EMPTY_TERMINAL_PANEL_VIEW),
          focused: panelKey,
        },
      }));
    }
    get().undoable({
      message: 'Panel moved',
      isSilent: true,
      isCurrent: () =>
        isSameDockLayout({ first: get().drawerGrid ?? EMPTY_DRAWER_GRID, second: next }),
      undo: () =>
        committedDockGrid({
          set,
          get,
          workspaceId,
          before: next,
          next: before,
          failureTitle: "Couldn't bring the panel back",
        }),
    });
    return true;
  };
};
