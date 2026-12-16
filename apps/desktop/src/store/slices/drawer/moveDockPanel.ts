import type { SessionId } from '@goodboy/types';
import type { DockMoveTarget, DockMoveUnit } from '@goodboy/ui';
import type { SliceDeps } from '../../slice-types';
import { committedDockGrid } from './dockGridMemory/committedDockGrid';
import { gridAfterDockMove } from './gridAfterDockMove';
import {
  EMPTY_DRAWER_GRID,
  EMPTY_TERMINAL_PANEL_VIEW,
  type TerminalPanelKey,
  type WorkspaceToolKind,
} from './state';

type MoveParams = {
  readonly sessionId: SessionId | null;
  readonly kind: WorkspaceToolKind | TerminalPanelKey;
  readonly target: DockMoveTarget;
  readonly unit?: DockMoveUnit;
};

export const moveDockPanel = ({ set, get }: SliceDeps) => {
  return async ({ sessionId, kind, target, unit = 'panel' }: MoveParams): Promise<boolean> => {
    const before = get().drawerGrid ?? EMPTY_DRAWER_GRID;
    const next = gridAfterDockMove({ before, kind, target, unit });
    if (next === null) {
      return false;
    }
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
