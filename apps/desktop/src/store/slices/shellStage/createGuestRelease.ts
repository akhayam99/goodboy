import type { WorkspaceId } from '@goodboy/types';
import { paneToolsOf, type PaneNode } from '@goodboy/ui';
import type { SliceDeps } from '../../slice-types';
import { committedDockGrid } from '../drawer/dockGridMemory/committedDockGrid';
import { dockGridOwner } from '../drawer/dockGridWrites';
import { gridWithoutStageTool } from '../drawer/dockStage/gridWithoutStageTool';
import { EMPTY_DRAWER_GRID } from '../drawer/state';
import { sessionById } from '../sessions/sessionIndex';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly tree: PaneNode | null;
};

export const createGuestRelease =
  ({ set, get }: SliceDeps) =>
  async ({ workspaceId, tree }: Params): Promise<boolean> => {
    const sessionId = dockGridOwner.read();
    const owner = sessionId === null ? undefined : sessionById(get().sessions, sessionId);
    if (owner === undefined || owner.workspaceId !== workspaceId) {
      return false;
    }
    const before = get().drawerGrid ?? EMPTY_DRAWER_GRID;
    const onStage = paneToolsOf({ tree }).map((tool) => tool.key);
    const stale = (before.stage?.keys ?? []).filter((key) => !onStage.includes(key));
    if (stale.length === 0) {
      return false;
    }
    const next = stale.reduce((grid, key) => gridWithoutStageTool({ grid, key }) ?? grid, before);
    return committedDockGrid({
      set,
      get,
      sessionId,
      before,
      next,
      failureTitle: "Couldn't put the panel back in the dock",
    });
  };
