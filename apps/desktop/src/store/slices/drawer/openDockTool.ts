import type { WorkspaceId } from '@goodboy/types';
import { dockLayoutAfterMove, type DockMoveTarget } from '@goodboy/ui';
import type { SliceDeps } from '../../slice-types';
import { committedDockGrid } from './dockGridMemory/committedDockGrid';
import { gridWithLayout } from './dockTabs/gridWithLayout';
import { layoutOf } from './dockTabs/layoutOf';
import { tabGroupsOf } from './dockTabs/tabGroupsOf';
import { isWorkspaceTool } from './isWorkspaceTool';
import { slotAfterOpen } from './slotAfterOpen';
import { EMPTY_DRAWER_GRID, type DrawerRequest } from './state';
import { isSameDockLayout } from './isSameDockLayout';

type OpenParams = {
  readonly workspaceId: WorkspaceId;
  readonly request: DrawerRequest;
  readonly target: DockMoveTarget | null;
};

export const openDockTool = ({ set, get }: SliceDeps) => {
  return async ({ workspaceId, request, target }: OpenParams): Promise<boolean> => {
    if (!isWorkspaceTool({ content: request })) {
      return false;
    }
    const state = get();
    const before = state.drawerGrid ?? EMPTY_DRAWER_GRID;
    const was = { drawer: state.drawer ?? null, drawerBack: state.drawerBack ?? null };
    const opened = slotAfterOpen({
      drawer: was.drawer,
      back: was.drawerBack,
      grid: before,
      request,
    });
    const kind = request.kind;
    const bottom = before.bottom?.keys ?? [];
    const layout = layoutOf({
      columns: before.columns,
      tabs: before.tabs,
      bottom,
      stage: before.stage?.keys,
    });
    const moved =
      target === null
        ? null
        : dockLayoutAfterMove({
            columns: layout.columns.map((column) => column.map((panel) => panel.kind)),
            groups: tabGroupsOf({ tabs: before.tabs }),
            bottom,
            key: kind,
            unit: 'cell',
            target,
            isIncoming: !before.columns.some((column) =>
              column.some((panel) => panel.kind === kind),
            ),
          });
    const next =
      moved === null
        ? opened.drawerGrid
        : {
            ...gridWithLayout({ grid: opened.drawerGrid, layout: moved, active: kind }),
            focus: { at: 'tool', kind } as const,
          };
    const slot = { drawer: opened.drawer, drawerBack: opened.drawerBack };
    const isApplied = await committedDockGrid({
      set,
      get,
      workspaceId,
      before,
      next,
      slot,
      failureTitle: "Couldn't open the panel",
    });
    if (!isApplied) {
      return false;
    }
    get().undoable({
      message: 'Panel opened',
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
          slot: was,
          failureTitle: "Couldn't close the panel",
        }),
    });
    return true;
  };
};
