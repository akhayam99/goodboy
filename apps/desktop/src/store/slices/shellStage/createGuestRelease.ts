import type { WorkspaceId } from '@goodboy/types';
import type { PaneNode } from '@goodboy/ui';
import type { SliceDeps } from '../../slice-types';
import { committedDockGrid } from '../drawer/dockGridMemory/committedDockGrid';
import { dockGridOwner } from '../drawer/dockGridWrites';
import { gridWithTreeGuests } from '../drawer/dockStage/gridWithTreeGuests';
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
    const next = gridWithTreeGuests({ grid: before, tree });
    if (next === before) {
      return null;
    }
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
