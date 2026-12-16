import type { SessionId, WorkspaceId } from '@goodboy/types';
import { paneToolsOf, type PaneNode } from '@goodboy/ui';
import type { SliceDeps } from '../../slice-types';
import { committedDockGrid } from '../drawer/dockGridMemory/committedDockGrid';
import { dockGridOwner } from '../drawer/dockGridWrites';
import { gridWithoutStageTool } from '../drawer/dockStage/gridWithoutStageTool';
import { EMPTY_DRAWER_GRID, type DrawerGrid } from '../drawer/state';
import { sessionById } from '../sessions/sessionIndex';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly tree: PaneNode | null;
};

export type GuestRelease = {
  readonly sessionId: SessionId | null;
  readonly before: DrawerGrid;
  readonly next: DrawerGrid;
};

export const createGuestRelease =
  ({ set, get }: SliceDeps) =>
  async ({ workspaceId, tree }: Params): Promise<GuestRelease | null> => {
    const sessionId = dockGridOwner.read();
    const owner = sessionId === null ? undefined : sessionById(get().sessions, sessionId);
    if (owner === undefined || owner.workspaceId !== workspaceId) {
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
      sessionId,
      before,
      next,
      failureTitle: "Couldn't put the panel back in the dock",
    });
    return isReleased ? { sessionId, before, next } : null;
  };
