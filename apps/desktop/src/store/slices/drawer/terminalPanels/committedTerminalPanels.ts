import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { SliceDeps } from '../../../slice-types';
import { sessionById } from '../../sessions/sessionIndex';
import { committedDockGrid } from '../dockGridMemory/committedDockGrid';
import { EMPTY_DRAWER_GRID, type DrawerGrid } from '../state';

type GridParams = {
  readonly grid: DrawerGrid;
};

type Params = SliceDeps & {
  readonly workspaceId: WorkspaceId;
  readonly sessionId: SessionId | null;
  readonly gridAfter: (params: GridParams) => DrawerGrid | null;
  readonly message: string;
  readonly failureTitle: string;
  readonly undoFailureTitle: string;
  readonly isUndoable: boolean;
};

export const committedTerminalPanels = async ({
  set,
  get,
  workspaceId,
  sessionId,
  gridAfter,
  message,
  failureTitle,
  undoFailureTitle,
  isUndoable,
}: Params): Promise<boolean> => {
  const session = sessionId === null ? null : sessionById(get().sessions, sessionId);
  if (session !== null && session?.workspaceId !== workspaceId) {
    return false;
  }
  const before = get().drawerGrid ?? EMPTY_DRAWER_GRID;
  const next = gridAfter({ grid: before });
  if (next === null) {
    return false;
  }
  const isCommitted = await committedDockGrid({ set, get, sessionId, before, next, failureTitle });
  if (!isCommitted) {
    return false;
  }
  if (isUndoable) {
    get().undoable({
      message,
      isSilent: true,
      isCurrent: () => (get().drawerGrid ?? EMPTY_DRAWER_GRID) === next,
      undo: () =>
        committedDockGrid({
          set,
          get,
          sessionId,
          before: next,
          next: before,
          failureTitle: undoFailureTitle,
        }),
    });
  }
  return true;
};
