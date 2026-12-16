import type { SessionId, WorkspaceId } from '@goodboy/types';
import { paneToolsOf } from '@goodboy/ui';
import type { SliceDeps } from '../../../slice-types';
import { sessionById } from '../../sessions/sessionIndex';
import { committedDockGrid } from '../dockGridMemory/committedDockGrid';
import { isExtraTerminalPanelKey } from './isExtraTerminalPanelKey';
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
  const nextStaged = next.stage?.keys ?? [];
  const onStage = paneToolsOf({ tree: get().shellStage[workspaceId] ?? null }).map(
    (tool) => tool.key,
  );
  const retiredKeys = (before.stage?.keys ?? []).filter(
    (key) => isExtraTerminalPanelKey({ key }) && !nextStaged.includes(key) && onStage.includes(key),
  );
  const retirement =
    retiredKeys.length === 0
      ? null
      : await get().retireStageTools({ workspaceId, keys: retiredKeys });
  if (isUndoable) {
    get().undoable({
      message,
      isSilent: true,
      isCurrent: () => (get().drawerGrid ?? EMPTY_DRAWER_GRID) === next,
      undo: async () => {
        const isBack = await committedDockGrid({
          set,
          get,
          sessionId,
          before: next,
          next: before,
          failureTitle: undoFailureTitle,
        });
        if (isBack && retirement !== null) {
          await retirement.restore();
        }
        return isBack;
      },
    });
  }
  return true;
};
