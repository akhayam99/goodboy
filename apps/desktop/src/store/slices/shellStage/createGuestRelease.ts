import type { WorkspaceId } from '@goodboy/types';
import { paneToolsOf, type PaneNode } from '@goodboy/ui';
import type { SliceDeps } from '../../slice-types';
import { committedDockGrid } from '../drawer/dockGridMemory/committedDockGrid';
import { dockGridOwner } from '../drawer/dockGridWrites';
import { gridWithoutStageTool } from '../drawer/dockStage/gridWithoutStageTool';
import { EMPTY_DRAWER_GRID, type DrawerGrid } from '../drawer/state';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly tree: PaneNode | null;
};

export type GuestRelease = {
  readonly workspaceId: WorkspaceId;
  readonly before: DrawerGrid;
  readonly next: DrawerGrid;
};

export const createGuestRelease =
  ({ set, get }: SliceDeps) =>
  async ({ workspaceId, tree }: Params): Promise<GuestRelease | null> => {
    if (dockGridOwner.read() !== workspaceId) {
      return null;
    }
    const before = get().drawerGrid ?? EMPTY_DRAWER_GRID;
    const onStage = paneToolsOf({ tree }).map((tool) => tool.key);
    const stale = (before.stage?.keys ?? []).filter((key) => !onStage.includes(key));
    if (stale.length === 0) {
      return null;
    }
    const next = stale.reduce((grid, key) => gridWithoutStageTool({ grid, key }) ?? grid, before);
    const isReleased = await committedDockGrid({
      set,
      get,
      workspaceId,
      before,
      next,
      failureTitle: "Couldn't put the panel back in the dock",
    });
    return isReleased ? { workspaceId, before, next } : null;
  };
